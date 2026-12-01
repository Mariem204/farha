// Farha · back-office · gestion financière.
// Données : tables finance_* (script sql/015_finance.sql), réservées aux administrateurs par la base (RLS + is_admin()).
// · Revenus : créés depuis les commandes payées par finance_sync_orders() (remboursements déduits, sans doublon).
// · Charges fixes : échéances générées par finance_generate_recurring(), à confirmer une fois payées.
// · Charges variables : saisies ici (justificatif facultatif, bucket privé « finance-receipts »).
// Les indicateurs sont recalculés à chaque chargement, donc après chaque modification.
(function () {
  'use strict';
  if (!window.FarhaAdmin) return;
  const { db, el, toast, confirm, registerRoute } = window.FarhaAdmin;

  const SVG = 'http://www.w3.org/2000/svg';
  const TYPES = { revenue: 'Revenu', refund: 'Remboursement', fixed: 'Charge fixe', variable: 'Charge variable' };
  // Don à SOS Gammarth : 4 DT déduits de chaque commande comptée dans les revenus (pas pour une commande remboursée).
  // Créé automatiquement, une seule fois par commande (référence unique « don:<commande> »).
  const DON = { amount: 4, currency: 'TND', name: 'SOS Gammarth' };
  const isDon = t => t.source === 'recurring' && /^don:/.test(t.source_ref || '');
  const CATS = { vente: 'Vente', remboursement: 'Remboursement', marketing: 'Marketing', hebergement: 'Hébergement', outils: 'Outils', publicite: 'Publicité', autres: 'Autres' };
  const EXPENSE_CATS = ['marketing', 'hebergement', 'outils', 'publicite', 'autres'];
  const FREQ = { monthly: 'Mensuelle', quarterly: 'Trimestrielle', yearly: 'Annuelle' };
  const STATUS = { confirmed: 'Confirmée', pending: 'Non payée' };
  const CURRENCIES = ['TND', 'USD', 'EUR', 'GBP', 'CAD', 'CHF', 'SAR', 'AED'];
  const CREDIT = t => t.tx_type === 'revenue';
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  const state = { tab: 'overview', period: 'all', month: ymNow(), year: String(new Date().getFullYear()), from: '', to: '', type: '' };
  let data = null; // { settings, recurring, tx, syncError }

  function ymNow() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function todayISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const num = v => Number(v || 0);
  const fmtNum = v => num(v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const money = (v, cur) => fmtNum(v) + ' ' + (cur || '');
  const fmtDay = d => { if (!d) return '—'; const [y, m, j] = d.split('-').map(Number); return new Date(y, m - 1, j).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }); };
  const missingSetup = e => /finance_|relation .* does not exist|PGRST20[02]|schema cache/i.test((e && (e.message || e.code)) || '');
  const errText = e => missingSetup(e) ? 'Le module n’est pas encore installé : exécutez le script sql/015_finance.sql dans l’éditeur SQL de Supabase.'
    : /permission denied|row-level|Accès refusé/i.test((e && e.message) || '') ? 'Action refusée : réservée aux administrateurs.'
    : (e && e.message) || String(e);

  // ---------- Chargement ----------
  async function loadAll(sync) {
    let syncError = null;
    if (sync) {
      // une charge dont la date de début a été avancée : ses échéances sont recréées depuis cette date (sans doublon, côté base)
      const [rec, refs] = await Promise.all([
        db.from('finance_recurring').select('id,start_date,next_due,is_active'),
        db.from('finance_transactions').select('source_ref').eq('source', 'recurring')
      ]);
      if (rec.error && missingSetup(rec.error)) return { fatal: rec.error };
      const have = new Set(((refs.data) || []).map(x => x.source_ref));
      for (const r of (rec.data || [])) {
        if (r.is_active && r.start_date <= todayISO() && r.next_due > r.start_date && !have.has(r.id + ':' + r.start_date))
          await db.from('finance_recurring').update({ next_due: r.start_date }).eq('id', r.id);
      }
      // échéances récurrentes puis revenus des commandes (sans doublon, côté base)
      const g = await db.rpc('finance_generate_recurring');
      if (g.error) { if (missingSetup(g.error)) return { fatal: g.error }; syncError = g.error.message; }
      const s = await db.rpc('finance_sync_orders');
      if (s.error) syncError = s.error.message;
    }
    const [settings, recurring, tx] = await Promise.all([
      db.from('finance_settings').select('*').eq('id', 1).maybeSingle(),
      db.from('finance_recurring').select('*').order('next_due'),
      db.from('finance_transactions').select('*').order('tx_date', { ascending: false }).order('created_at', { ascending: false }).limit(10000)
    ]);
    const err = settings.error || recurring.error || tx.error;
    // échéances créées sans taux : le taux des réglages leur est appliqué dès qu'il existe
    if (!err && settings.data) {
      const S = settings.data, fixes = tx.data.filter(t => t.source === 'recurring' && t.status === 'pending' && t.fx_rate == null
        && (t.currency === S.base_currency || (S.rates || {})[t.currency] > 0));
      for (const t of fixes) {
        const rate = t.currency === S.base_currency ? 1 : Number(S.rates[t.currency]);
        const u = await db.from('finance_transactions').update({ fx_rate: rate, base_currency: S.base_currency }).eq('id', t.id);
        if (!u.error) Object.assign(t, { fx_rate: rate, base_currency: S.base_currency, amount_base: Math.round(num(t.amount) * rate * 1000) / 1000 });
      }
    }
    if (err) return { fatal: err };
    if (!settings.data) return { fatal: { message: 'finance_settings vide' } };
    if (sync && !err) {
      const S = settings.data, rate = DON.currency === S.base_currency ? 1 : Number((S.rates || {})[DON.currency]) || null;
      const refunded = new Set(tx.data.filter(t => t.source === 'order_refund').map(t => t.source_ref));
      // commandes payées (non remboursées) et revenus saisis à la main : 4 DT de don chacun
      const orders = tx.data.filter(t => t.source === 'order' && !refunded.has(t.source_ref))
        .concat(tx.data.filter(t => t.source === 'manual' && t.tx_type === 'revenue').map(t => Object.assign({}, t, { source_ref: 'm:' + t.id })));
      const wanted = new Set(orders.map(o => 'don:' + o.source_ref));
      const skip = new Set(((S.rates || {})._sans_don) || []);
      const dons = tx.data.filter(isDon), have = new Set(dons.map(t => t.source_ref));
      const add = rate ? orders.filter(o => !have.has('don:' + o.source_ref) && !skip.has('don:' + o.source_ref)).map(o => ({
        tx_date: o.tx_date, description: ('Don ' + DON.name + ' · ' + (o.source === 'manual' ? 'Commande ' : '') + o.description).slice(0, 200), category: 'autres', tx_type: 'variable',
        amount: DON.amount, currency: DON.currency, base_currency: S.base_currency, fx_rate: rate, status: 'confirmed', source: 'recurring', source_ref: 'don:' + o.source_ref })) : [];
      const drop = dons.filter(t => !wanted.has(t.source_ref));
      if (add.length) { const r = await db.from('finance_transactions').insert(add); if (r.error) syncError = 'dons ' + DON.name + ' : ' + r.error.message; }
      for (const t of drop) await db.from('finance_transactions').delete().eq('id', t.id);
      if (add.length || drop.length) {
        const again = await db.from('finance_transactions').select('*').order('tx_date', { ascending: false }).order('created_at', { ascending: false }).limit(10000);
        if (!again.error) tx.data = again.data;
      }
    }
    return { settings: settings.data, recurring: recurring.data, tx: tx.data, syncError };
  }

  async function render(box) {
    const host = el('div', {});
    box.append(host);
    host.append(el('p', { class: 'lead' }, 'Synchronisation des commandes et des échéances…'));
    data = await loadAll(true);
    draw(host);
  }
  async function reload(host, sync) {
    data = await loadAll(sync);
    draw(host);
  }

  // ---------- Filtres ----------
  function inPeriod(d) {
    if (state.period === 'month') return d.slice(0, 7) === state.month;
    if (state.period === 'year') return d.slice(0, 4) === state.year;
    if (state.period === 'custom') return (!state.from || d >= state.from) && (!state.to || d <= state.to);
    return true;
  }
  function filtered() { return data.tx.filter(t => inPeriod(t.tx_date) && (!state.type || t.tx_type === state.type)); }
  // comptée : convertie dans la devise de référence actuelle (les échéances dues comptent dès leur date, payées ou non)
  const counted = t => t.amount_base != null && t.base_currency === data.settings.base_currency;

  function totals(list) {
    const s = { revenue: 0, refund: 0, fixed: 0, variable: 0, don: 0 };
    list.filter(counted).forEach(t => { s[isDon(t) ? 'don' : t.tx_type] += num(t.amount_base); });
    const revenue = s.revenue - s.refund, expenses = s.fixed + s.variable + s.don, profit = revenue - expenses;
    return { revenue, fixed: s.fixed, variable: s.variable + s.don, don: s.don, expenses, profit, margin: revenue > 0 ? profit / revenue * 100 : null, refunds: s.refund };
  }

  // ---------- Affichage ----------
  function draw(host) {
    if (data.fatal) {
      host.replaceChildren(el('div', { class: 'empty' }, el('strong', {}, 'Gestion financière indisponible'), errText(data.fatal)));
      return;
    }
    const base = data.settings.base_currency;
    const tabs = el('div', { class: 'tabs fin-tabs', role: 'tablist' });
    [['overview', 'Vue d’ensemble'], ['history', 'Historique'], ['tx', 'Transactions'], ['recurring', 'Charges fixes'], ['variable', 'Charges variables'], ['settings', 'Réglages']].forEach(([k, label]) => {
      const b = el('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(state.tab === k) }, label);
      b.onclick = () => { state.tab = k; draw(host); };
      tabs.append(b);
    });
    const parts = [tabs];
    if (data.syncError) parts.push(el('p', { class: 'note' }, 'Synchronisation incomplète : ' + data.syncError));
    const other = data.tx.filter(t => t.base_currency !== base).length;
    if (other) parts.push(el('p', { class: 'note' }, other + ' transaction(s) enregistrée(s) avec une autre devise de référence ne sont pas comptées dans les totaux en ' + base + '.'));
    const noRate = data.tx.filter(t => t.fx_rate == null);
    if (noRate.length) {
      const curs = [...new Set(noRate.map(t => t.currency))].join(', ');
      const go = el('button', { type: 'button', class: 'btn primary sm', style: 'margin-left:8px' }, 'Renseigner le taux');
      go.onclick = () => { state.tab = 'settings'; draw(host); };
      parts.push(el('p', { class: 'note' }, noRate.length + ' échéance(s) en ' + curs + ' ne peuvent pas être comptées : le taux de conversion ' + curs + ' → ' + base + ' n’est pas renseigné.', go));
    }

    if (state.tab === 'overview' || state.tab === 'tx' || state.tab === 'history') parts.push(filters(host));
    if (state.tab === 'overview') parts.push(...overview(host));
    if (state.tab === 'history') parts.push(kpiTiles(filtered()), historyCard(host, filtered()));
    if (state.tab === 'variable') parts.push(variableView(host));
    if (state.tab === 'tx') parts.push(transactions(host));
    if (state.tab === 'recurring') parts.push(recurringView(host));
    if (state.tab === 'settings') parts.push(settingsView(host));
    host.replaceChildren(...parts);
  }

  function filters(host) {
    const period = el('select', { 'aria-label': 'Période' },
      [['month', 'Mois'], ['year', 'Année'], ['custom', 'Période personnalisée'], ['all', 'Tout']].map(([k, v]) => el('option', { value: k }, v)));
    period.value = state.period;
    const month = el('input', { type: 'month', value: state.month, 'aria-label': 'Mois' });
    const years = [...new Set(data.tx.map(t => t.tx_date.slice(0, 4)).concat(String(new Date().getFullYear())))].sort().reverse();
    const year = el('select', { 'aria-label': 'Année' }, years.map(y => el('option', { value: y }, y)));
    year.value = state.year;
    const from = el('input', { type: 'date', value: state.from, 'aria-label': 'Du' });
    const to = el('input', { type: 'date', value: state.to, 'aria-label': 'Au' });
    const type = el('select', { 'aria-label': 'Type de transaction' }, el('option', { value: '' }, 'Tous types'),
      Object.entries(TYPES).map(([k, v]) => el('option', { value: k }, v)));
    type.value = state.type;
    month.hidden = state.period !== 'month'; year.hidden = state.period !== 'year';
    from.hidden = to.hidden = state.period !== 'custom';
    const apply = () => {
      Object.assign(state, { period: period.value, month: month.value || ymNow(), year: year.value, from: from.value, to: to.value, type: type.value });
      draw(host);
    };
    [period, month, year, from, to, type].forEach(c => { c.onchange = apply; });
    const sync = el('button', { type: 'button', class: 'btn ghost sm' }, '↻ Synchroniser');
    sync.onclick = async () => { sync.disabled = true; sync.textContent = 'Synchronisation…'; await reload(host, true); toast('Commandes et échéances synchronisées.', 'ok'); };
    const rev = el('button', { type: 'button', class: 'btn primary sm' }, '+ Revenu hors commande');
    rev.onclick = () => revenueForm(host, null);
    // Synchroniser et Revenu hors commande : seulement dans l'onglet Historique
    const extra = state.tab === 'history' ? [el('span', { class: 'fin-spacer' }), rev, sync] : [];
    return el('div', { class: 'toolbar' }, period, month, year, from, to, type, ...extra);
  }

  function overview(host) {
    const list = filtered();
    return [monthlyTable(list), monthlyChart(list)];
  }

  // Chiffres par mois (revenus, dépenses, bénéfice) avec la ligne de total
  function monthlyTable(list) {
    const base = data.settings.base_currency, by = {};
    list.filter(counted).forEach(t => {
      const m = t.tx_date.slice(0, 7), r = by[m] || (by[m] = { revenue: 0, expenses: 0 });
      if (t.tx_type === 'revenue') r.revenue += num(t.amount_base);
      else if (t.tx_type === 'refund') r.revenue -= num(t.amount_base);
      else r.expenses += num(t.amount_base);
    });
    const months = Object.keys(by).sort();
    const box = el('section', { class: 'card fin-month' }, el('h3', {}, 'Chiffres par mois'));
    if (!months.length) { box.append(el('p', { class: 'sub' }, 'Aucune transaction sur cette période.')); return box; }
    const tot = { revenue: 0, expenses: 0 };
    const rows = months.map(m => { const r = by[m], p = r.revenue - r.expenses; tot.revenue += r.revenue; tot.expenses += r.expenses;
      return el('tr', {}, el('td', {}, monthLabel(m)), el('td', { class: 'num fin-credit' }, money(r.revenue, base)), el('td', { class: 'num fin-debit' }, money(r.expenses, base)),
        el('td', { class: 'num ' + (p >= 0 ? 'fin-credit' : 'fin-debit') }, money(p, base))); });
    const tp = tot.revenue - tot.expenses;
    box.append(el('div', { class: 'table-wrap' }, el('table', { class: 'fin-hist' },
      el('thead', {}, el('tr', {}, ['Mois', 'Revenus', 'Dépenses', 'Bénéfice'].map((h, i) => el('th', { scope: 'col', class: i ? 'num' : '' }, h)))),
      el('tbody', {}, rows),
      el('tfoot', {}, el('tr', {}, el('th', { scope: 'row' }, 'Total'), el('td', { class: 'num fin-credit' }, money(tot.revenue, base)),
        el('td', { class: 'num fin-debit' }, money(tot.expenses, base)), el('td', { class: 'num ' + (tp >= 0 ? 'fin-credit' : 'fin-debit') }, money(tp, base)))))));
    return box;
  }

  // Indicateurs (cartes compactes de l'onglet Historique)
  function kpiTiles(list) {
    const base = data.settings.base_currency, t = totals(list);
    const pending = list.filter(x => x.status === 'pending');
    const tile = (label, value, sub, cls) => el('div', { class: 'tile' }, el('span', { class: 'tile-label' }, label),
      el('span', { class: 'tile-value ' + (cls || '') }, value), el('span', { class: 'sub' }, sub || ''));
    const tiles = el('div', { class: 'tiles fin-mini' },
      tile('Revenus', money(t.revenue, base), t.refunds ? 'remboursements déduits : ' + money(t.refunds, base) : 'commandes payées', 'fin-credit'),
      tile('Charges fixes', money(t.fixed, base), pending.length ? 'dont ' + pending.length + ' non payée(s)' : 'échéances de la période', 'fin-debit'),
      tile('Charges variables', money(t.variable, base), t.don ? 'dont ' + money(t.don, base) + ' de dons ' + DON.name : 'dépenses ponctuelles', 'fin-debit'),
      tile('Dépenses totales', money(t.expenses, base), 'fixes + variables', 'fin-debit'),
      tile('Bénéfice net', money(t.profit, base), 'revenus − dépenses', t.profit >= 0 ? 'fin-credit' : 'fin-debit'),
      tile('Marge bénéficiaire', t.margin == null ? '—' : t.margin.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %', t.margin == null ? 'pas de revenu sur la période' : 'bénéfice / revenus', t.margin != null && t.margin < 0 ? 'fin-debit' : ''));
    return tiles;
  }

  // Petites actions sous une ligne de l'historique
  function lineActions(host, t) {
    const box = el('div', { class: 'fin-line-actions' });
    const link = (label, fn) => { const b = el('button', { type: 'button', class: 'link' }, label); b.onclick = fn; box.append(b); };
    if (t.source === 'manual') {
      link('Modifier', () => (t.tx_type === 'revenue' ? revenueForm : expenseForm)(host, t));
      link('Supprimer', () => removeTx(host, t));
    } else if (t.source === 'recurring' && !isDon(t) && t.status === 'pending') link('Confirmer le paiement', () => confirmPayment(host, t));
    return box.childNodes.length ? box : '';
  }

  async function orderUnpaid(host, t) {
    if (!(await confirm('Retirer cette commande des gains ?', t.description + ' repassera en « Non payée » dans les Commandes et sortira des gains (avec son don). Vous pourrez la remarquer payée plus tard.', 'Retirer'))) return;
    const { error } = await db.from('orders').update({ payment_status: 'unpaid', payment_method: null, payment_reference: null }).eq('id', t.source_ref);
    if (error) { toast(errText(error), 'error'); return; }
    toast('Commande retirée des gains.', 'ok'); reload(host, true);
  }

  async function removeDon(host, t) {
    if (!(await confirm('Supprimer ce don ?', t.description + ' · ' + money(t.amount, t.currency) + '. Il ne sera plus recréé pour cette commande.', 'Supprimer'))) return;
    const S = data.settings, rates = Object.assign({}, S.rates || {}), list = new Set(rates._sans_don || []);
    list.add(t.source_ref); rates._sans_don = [...list];
    const u = await db.from('finance_settings').update({ rates }).eq('id', 1);
    if (u.error) { toast(errText(u.error), 'error'); return; }
    const { error } = await db.from('finance_transactions').delete().eq('id', t.id);
    if (error) { toast(errText(error), 'error'); return; }
    toast('Don supprimé.', 'ok'); reload(host, false);
  }
  async function cancelRefund(host, t) {
    if (!(await confirm('Supprimer ce remboursement ?', t.description + ' : la commande repassera en « Payée » et son montant comptera de nouveau dans les gains.', 'Supprimer'))) return;
    const { error } = await db.from('orders').update({ payment_status: 'paid' }).eq('id', t.source_ref);
    if (error) { toast(errText(error), 'error'); return; }
    toast('Remboursement supprimé.', 'ok'); reload(host, true);
  }

  // Revenu hors commande (saisie manuelle)
  function revenueForm(host, tx) {
    const base = data.settings.base_currency;
    const f = {
      description: el('input', { required: '', maxlength: '200', value: tx ? tx.description : '', placeholder: 'ex. Invitation personnalisée Nesrine' }),
      amount: el('input', { type: 'text', inputmode: 'decimal', value: tx ? String(num(tx.amount)) : '', placeholder: 'ex. 100' }),
      date: el('input', { type: 'date', value: tx ? tx.tx_date : todayISO() }),
      comment: el('textarea', { rows: '2', maxlength: '1000' }, tx && tx.comment || '')
    };
    sheet(tx ? 'Modifier le revenu' : 'Revenu hors commande', el('div', {},
      el('label', {}, 'Description', f.description),
      el('div', { class: 'grid2' }, el('label', {}, 'Montant (' + base + ')', f.amount), el('label', {}, 'Date', f.date)),
      el('label', {}, 'Commentaire (facultatif)', f.comment),
      el('p', { class: 'sub' }, 'À utiliser pour un encaissement qui n’a pas de commande dans le back-office. Sinon, marquez la commande comme payée.')), async () => {
      const description = f.description.value.trim(), amount = parseAmount(f.amount.value);
      if (description.length < 2) throw new Error('Indiquez une description.');
      if (!(amount > 0) || amount >= 1e8) throw new Error('Montant invalide : saisissez un nombre positif.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) throw new Error('Date invalide.');
      const dup = data.tx.find(x => x.source === 'manual' && x.tx_type === 'revenue' && (!tx || x.id !== tx.id) && x.tx_date === f.date.value && num(x.amount) === amount && x.description.trim().toLowerCase() === description.toLowerCase());
      if (dup && !(await confirm('Revenu déjà enregistré ?', 'Un revenu identique existe déjà ce jour-là. L’enregistrer quand même ?', 'Enregistrer quand même'))) return false;
      const row = { tx_date: f.date.value, description, category: 'vente', tx_type: 'revenue', amount, currency: base, base_currency: base, fx_rate: 1, status: 'confirmed', source: 'manual', comment: f.comment.value.trim() || null };
      const res = tx ? await db.from('finance_transactions').update(row).eq('id', tx.id) : await db.from('finance_transactions').insert(row);
      if (res.error) throw res.error;
      toast(tx ? 'Revenu modifié.' : 'Revenu enregistré.', 'ok'); await reload(host, false); return true;
    }, tx ? 'Enregistrer' : 'Ajouter le revenu');
  }

  // Historique détaillé : chaque opération sur sa ligne (référence de commande, dépense…) dans sa colonne,
  // regroupées par mois (ou par jour) avec le sous-total et le résultat de la période, puis le total général.
  function historyCard(host, list) {
    const base = data.settings.base_currency, byDay = state.hist === 'day';
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Regrouper par' });
    [['month', 'Par mois'], ['day', 'Par jour']].forEach(([k, v]) => {
      const b = el('button', { type: 'button', 'aria-pressed': String((state.hist || 'month') === k) }, v);
      b.onclick = () => { state.hist = k; draw(host); };
      seg.append(b);
    });
    const box = el('section', { class: 'card' }, el('div', { class: 'fin-head' }, el('h3', {}, 'Historique'), seg));
    const col = t => t.tx_type === 'fixed' ? 'fixed' : t.tx_type === 'variable' ? 'variable' : 'gain';
    const sign = t => t.tx_type === 'refund' ? -1 : 1;
    const groups = {};
    list.slice().sort((a, b) => b.tx_date.localeCompare(a.tx_date) || (a.created_at || '').localeCompare(b.created_at || '')).forEach(t => {
      const k = byDay ? t.tx_date : t.tx_date.slice(0, 7); (groups[k] = groups[k] || []).push(t);
    });
    const keys = Object.keys(groups).sort().reverse();
    if (!keys.length) { box.append(el('p', { class: 'sub' }, 'Aucune transaction sur cette période.')); return box; }
    const COLS = ['fixed', 'variable', 'gain'];
    const cell = (v, cls) => el('td', { class: 'num ' + cls }, v ? money(v, base) : '');
    const zero = () => ({ fixed: 0, variable: 0, gain: 0 });
    const result = s => s.gain - s.fixed - s.variable;
    const grand = zero(), body = [];
    keys.forEach(k => {
      const sub = zero();
      body.push(el('tr', { class: 'fin-group' }, el('th', { scope: 'rowgroup', colspan: '6' }, byDay ? fmtDay(k) : monthLabel(k))));
      // dons de la période : une seule ligne (le détail par commande reste dans Transactions)
      const dons = groups[k].filter(t => isDon(t) && counted(t));
      groups[k].filter(t => !isDon(t)).forEach(t => {
        const c = col(t), ok = counted(t), v = ok ? sign(t) * num(t.amount_base) : 0;
        if (ok) { sub[c] += v; grand[c] += v; }
        const ref = t.source === 'order' || t.source === 'order_refund' ? t.description.replace(/^(Commande|Remboursement) /, '') : isDon(t) ? t.description.replace(/^Don SOS Gammarth · Commande /, '') : t.description;
        const what = t.tx_type === 'revenue' ? 'Commande' : t.tx_type === 'refund' ? 'Remboursement' : isDon(t) ? 'Don ' + DON.name : CATS[t.category] || '';
        const tags = [t.status === 'pending' ? 'non payée' : '', !ok ? (t.amount_base == null ? 'sans taux, non comptée' : 'autre devise de référence') : '',
          t.currency !== base && t.amount_base != null ? money(t.amount, t.currency) + ' × ' + fmtNum(t.fx_rate) : ''].filter(Boolean).join(' · ');
        body.push(el('tr', {},
          el('td', {}, fmtDay(t.tx_date)),
          el('td', {}, el('span', { class: 'fin-what' }, what), ' ', ref, tags ? el('div', { class: 'sub' }, tags) : '', lineActions(host, t)),
          ...COLS.map(x => x === c ? cell(ok ? v : 0, x === 'gain' ? (v < 0 ? 'fin-debit' : 'fin-credit') : 'fin-debit') : el('td', {}, '')),
          el('td', {}, '')));
      });
      if (dons.length) {
        const v = dons.reduce((a, t) => a + num(t.amount_base), 0);
        sub.variable += v; grand.variable += v;
        const unit = dons.every(t => num(t.amount) === num(dons[0].amount)) ? fmtNum(dons[0].amount).replace(/,00$/, '') + ' ' + dons[0].currency.replace('TND', 'DT') : 'montants divers';
        body.push(el('tr', { class: 'fin-don-row' }, el('td', {}, ''),
          el('td', {}, el('span', { class: 'fin-what' }, 'Don'), ' ' + DON.name + ' (' + dons.length + ' × ' + unit + ')', el('div', { class: 'sub' }, '4 DT par commande · détail dans Transactions')),
          el('td', {}, ''), cell(v, 'fin-don'), el('td', {}, ''), el('td', {}, '')));
      }
      const r = result(sub);
      body.push(el('tr', { class: 'fin-subtotal' }, el('th', { scope: 'row', colspan: '2' }, 'Total ' + (byDay ? fmtDay(k) : monthLabel(k))),
        cell(sub.fixed, 'fin-debit'), cell(sub.variable, 'fin-debit'), cell(sub.gain, 'fin-credit'),
        el('td', { class: 'num ' + (r >= 0 ? 'fin-credit' : 'fin-debit') }, money(r, base))));
    });
    const gr = result(grand);
    box.append(el('div', { class: 'table-wrap' }, el('table', { class: 'fin-hist' },
      el('thead', {}, el('tr', {}, ['Date', 'Détail', 'Dépenses fixes', 'Dépenses variables', 'Gains', 'Résultat'].map((h, i) => el('th', { scope: 'col', class: i > 1 ? 'num' : '' }, h)))),
      el('tbody', {}, body),
      el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', colspan: '2' }, 'Total général'),
        el('td', { class: 'fin-debit num' }, money(grand.fixed, base)), el('td', { class: 'fin-debit num' }, money(grand.variable, base)),
        el('td', { class: 'fin-credit num' }, money(grand.gain, base)),
        el('td', { class: 'num ' + (gr >= 0 ? 'fin-credit' : 'fin-debit') }, money(gr, base)))))));
    return box;
  }

  // Revenus, dépenses et bénéfice par mois (barres groupées), avec le tableau des chiffres.
  function monthlyChart(list) {
    const base = data.settings.base_currency;
    const by = {};
    list.filter(counted).forEach(t => {
      const m = t.tx_date.slice(0, 7), r = by[m] || (by[m] = { revenue: 0, expenses: 0 });
      if (t.tx_type === 'revenue') r.revenue += num(t.amount_base);
      else if (t.tx_type === 'refund') r.revenue -= num(t.amount_base);
      else r.expenses += num(t.amount_base);
    });
    const months = Object.keys(by).sort().slice(-24);
    const box = el('section', { class: 'card chart-card' }, el('h3', {}, 'Revenus, dépenses et bénéfice par mois'));
    if (!months.length) { box.append(el('p', { class: 'sub' }, 'Aucune transaction confirmée sur cette période.')); return box; }
    const rows = months.map(m => ({ m, revenue: by[m].revenue, expenses: by[m].expenses, profit: by[m].revenue - by[m].expenses }));
    const content = document.getElementById('content');
    const W = Math.max(300, Math.min(1100, ((content && content.clientWidth) || 760) - 80)), H = 240, L = 8, R = 8, T = 14, B = 28;
    const hi = Math.max(0, ...rows.map(r => Math.max(r.revenue, r.expenses, r.profit)));
    const lo = Math.min(0, ...rows.map(r => r.profit));
    const span = (hi - lo) || 1, y = v => T + (hi - v) / span * (H - T - B);
    const step = (W - L - R) / rows.length, bw = Math.max(3, Math.min(22, (step - 8) / 3));
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'bars fin-bars'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Revenus, dépenses et bénéfice par mois. Détail dans le tableau ci-dessous.');
    const add = (tag, attrs) => { const n = document.createElementNS(SVG, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); svg.append(n); return n; };
    add('line', { x1: L, x2: W - R, y1: y(0), y2: y(0), class: 'axis' });
    const tip = el('div', { class: 'chart-tip', hidden: '' });
    const every = Math.ceil(rows.length / Math.max(2, Math.floor(W / 80)));
    rows.forEach((r, i) => {
      const x0 = L + i * step + (step - bw * 3 - 4) / 2;
      [['revenue', 'fin-rev'], ['expenses', 'fin-exp'], ['profit', 'fin-pro']].forEach(([k, cls], j) => {
        const v = r[k]; if (!v) return;
        const top = Math.min(y(v), y(0)), h = Math.max(2, Math.abs(y(v) - y(0)));
        add('rect', { x: x0 + j * (bw + 2), y: top, width: bw, height: h, rx: Math.min(3, bw / 2), class: cls });
      });
      if (i % every === 0 || i === rows.length - 1) { const tx = add('text', { x: L + i * step + step / 2, y: H - 8, class: 'tick', 'text-anchor': 'middle' }); tx.textContent = monthLabel(r.m); }
      const hit = add('rect', { x: L + i * step, y: T, width: step, height: H - T - B, class: 'hit' });
      hit.addEventListener('mouseenter', () => {
        tip.replaceChildren(el('strong', {}, monthLabel(r.m)), el('span', { class: 'fin-credit' }, 'Revenus : ' + money(r.revenue, base)),
          el('span', { class: 'fin-debit' }, 'Dépenses : ' + money(r.expenses, base)), el('span', {}, 'Bénéfice : ' + money(r.profit, base)));
        tip.hidden = false; tip.style.left = Math.min(85, Math.max(15, (L + i * step + step / 2) / W * 100)) + '%'; hit.classList.add('on');
      });
      hit.addEventListener('mouseleave', () => { tip.hidden = true; hit.classList.remove('on'); });
    });
    const legend = el('p', { class: 'fin-legend' }, el('span', { class: 'k fin-rev' }), 'Revenus', el('span', { class: 'k fin-exp' }), 'Dépenses', el('span', { class: 'k fin-pro' }), 'Bénéfice');
    box.append(legend, el('div', { class: 'chart-wrap' }, svg, tip));
    return box;
  }

  function transactions(host) {
    const base = data.settings.base_currency, list = filtered();
    const add = el('button', { type: 'button', class: 'btn primary sm' }, '+ Nouvelle dépense');
    add.onclick = () => expenseForm(host, null);
    const csv = el('button', { type: 'button', class: 'btn ghost sm' }, 'Export CSV');
    const xls = el('button', { type: 'button', class: 'btn ghost sm' }, 'Export Excel');
    csv.onclick = () => exportRows(list, 'csv');
    xls.onclick = () => exportRows(list, 'xlsx');
    const head = el('div', { class: 'toolbar' }, add, csv, xls, el('span', { class: 'sub' }, list.length + ' transaction' + (list.length > 1 ? 's' : '')));
    if (!list.length) return el('div', {}, head, el('div', { class: 'empty' }, el('strong', {}, 'Aucune transaction'), 'Aucune transaction ne correspond à ces filtres.'));
    const rows = list.map(t => {
      const credit = CREDIT(t), actions = el('div', { class: 'row-actions' });
      if (t.source === 'manual') {
        const e = el('button', { type: 'button', class: 'btn ghost sm' }, 'Modifier'); e.onclick = () => (t.tx_type === 'revenue' ? revenueForm : expenseForm)(host, t);
        const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => removeTx(host, t);
        actions.append(e, d);
      } else if (isDon(t)) {
        const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => removeDon(host, t); actions.append(d);
      } else if (t.source === 'recurring') {
        if (t.status === 'pending') { const c = el('button', { type: 'button', class: 'btn primary sm' }, 'Confirmer le paiement'); c.onclick = () => confirmPayment(host, t); actions.append(c); }
        const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => removeTx(host, t); actions.append(d);
      } else if (t.source === 'order') {
        const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => orderUnpaid(host, t); actions.append(d);
      } else if (t.source === 'order_refund') {
        const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => cancelRefund(host, t); actions.append(d);
      }
      if (t.receipt_path) { const r = el('button', { type: 'button', class: 'btn ghost sm' }, 'Justificatif'); r.onclick = () => openReceipt(t.receipt_path); actions.append(r); }
      const conv = t.currency !== t.base_currency ? (t.amount_base != null ? '≈ ' + money(t.amount_base, t.base_currency) + ' (taux ' + fmtNum(t.fx_rate) + ')' : 'taux à renseigner') : '';
      return el('tr', {},
        el('td', {}, fmtDay(t.tx_date)),
        el('td', {}, t.description, t.comment ? el('div', { class: 'sub' }, t.comment) : ''),
        el('td', {}, isDon(t) ? DON.name : (CATS[t.category] || t.category)),
        el('td', {}, el('span', { class: 'badge fin-t-' + (isDon(t) ? 'don' : t.tx_type) }, isDon(t) ? 'Don' : TYPES[t.tx_type])),
        el('td', { class: 'fin-credit num' }, credit ? fmtNum(t.amount) : ''),
        el('td', { class: (isDon(t) ? 'fin-don' : 'fin-debit') + ' num' }, credit ? '' : fmtNum(t.amount), conv && !credit ? el('div', { class: 'sub' }, conv) : ''),
        el('td', {}, t.currency, conv && credit ? el('div', { class: 'sub' }, conv) : ''),
        el('td', {}, statusBadge(host, t)),
        el('td', {}, actions));
    });
    return el('div', {}, head, el('div', { class: 'table-wrap' }, el('table', { class: 'fin-table' },
      el('thead', {}, el('tr', {}, ['Date', 'Description', 'Catégorie', 'Type', 'Crédit', 'Débit', 'Devise', 'Statut', 'Actions'].map(h => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, rows))));
  }

  // Statut cliquable : Confirmée ⇄ Non payée
  function statusBadge(host, t) {
    const b = el('button', { type: 'button', class: 'badge fin-status ' + (t.status === 'pending' ? 'pay-pending' : 'pay-paid'),
      title: t.status === 'pending' ? 'Cliquer pour confirmer le paiement' : 'Cliquer pour passer en « Non payée »' }, STATUS[t.status] + ' ▾');
    b.onclick = () => toggleStatus(host, t);
    return b;
  }
  async function toggleStatus(host, t) {
    if (t.source === 'order') return orderUnpaid(host, t); // une commande « non payée » se retire des gains (statut de la commande)
    if (t.source === 'order_refund') return cancelRefund(host, t);
    if (t.status === 'pending') {
      if (t.fx_rate == null) return confirmPayment(host, t); // le taux est demandé
      const { error } = await db.from('finance_transactions').update({ status: 'confirmed' }).eq('id', t.id);
      if (error) return toast(errText(error), 'error');
      toast('Paiement confirmé.', 'ok');
    } else {
      const { error } = await db.from('finance_transactions').update({ status: 'pending' }).eq('id', t.id);
      if (error) return toast(errText(error), 'error');
      toast('Transaction passée en « Non payée ».', 'ok');
    }
    reload(host, false);
  }

  // Onglet Charges variables : dépenses ponctuelles saisies (les dons SOS sont listés dans Transactions)
  function variableView(host) {
    const base = data.settings.base_currency;
    const add = el('button', { type: 'button', class: 'btn primary sm' }, '+ Nouvelle charge variable');
    add.onclick = () => expenseForm(host, null);
    const list = data.tx.filter(t => t.tx_type === 'variable' && !isDon(t)); // toutes les charges variables, sans filtre
    const total = list.filter(counted).reduce((a, t) => a + num(t.amount_base), 0);
    const head = el('div', { class: 'toolbar' }, add, el('span', { class: 'sub' }, list.length + ' dépense' + (list.length > 1 ? 's' : '') + ' · total ' + money(total, base)));
    if (!list.length) return el('div', {}, head, el('div', { class: 'empty' }, el('strong', {}, 'Aucune charge variable'), 'Ajoutez vos dépenses ponctuelles : marketing, hébergement, outils, publicité…'));
    const rows = list.map(t => {
      const e = el('button', { type: 'button', class: 'btn ghost sm' }, 'Modifier'); e.onclick = () => expenseForm(host, t);
      const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer'); d.onclick = () => removeTx(host, t);
      const actions = el('div', { class: 'row-actions' }, e, d);
      if (t.receipt_path) { const r = el('button', { type: 'button', class: 'btn ghost sm' }, 'Justificatif'); r.onclick = () => openReceipt(t.receipt_path); actions.append(r); }
      return el('tr', {}, el('td', {}, fmtDay(t.tx_date)), el('td', {}, t.description, t.comment ? el('div', { class: 'sub' }, t.comment) : ''),
        el('td', {}, CATS[t.category] || t.category), el('td', { class: 'fin-debit num' }, money(t.amount, t.currency),
          t.currency !== t.base_currency && t.amount_base != null ? el('div', { class: 'sub' }, '≈ ' + money(t.amount_base, t.base_currency)) : ''),
        el('td', {}, statusBadge(host, t)), el('td', {}, actions));
    });
    return el('div', {}, head, el('div', { class: 'table-wrap' }, el('table', { class: 'fin-table' },
      el('thead', {}, el('tr', {}, ['Date', 'Description', 'Catégorie', 'Montant', 'Statut', 'Actions'].map(h => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, rows))));
  }

  // ---------- Saisie ----------
  function currencySelect(value) {
    const list = [...new Set([data.settings.base_currency].concat(CURRENCIES, Object.keys(data.settings.rates || {}).filter(c => /^[A-Z]{3}$/.test(c))))];
    const s = el('select', { 'aria-label': 'Devise' }, list.map(c => el('option', { value: c }, c)));
    s.value = value || data.settings.base_currency;
    return s;
  }
  function rateFor(cur) { return cur === data.settings.base_currency ? 1 : (data.settings.rates || {})[cur] || ''; }
  function parseAmount(v) { const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 1000) / 1000 : NaN; }
  function sheet(title, body, onSubmit, submitLabel) {
    const st = el('p', { class: 'status', role: 'status' });
    const ok = el('button', { type: 'submit', class: 'btn primary' }, submitLabel || 'Enregistrer');
    const cancel = el('button', { type: 'button', class: 'btn ghost' }, 'Annuler');
    const form = el('form', { class: 'sheet-form', novalidate: '' }, el('div', { class: 'sheet-head' }, el('h2', {}, title)), body, st, el('div', { class: 'actions' }, cancel, ok));
    const dlg = el('dialog', { class: 'sheet' }, form);
    document.body.append(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal();
    cancel.onclick = () => dlg.close();
    form.onsubmit = async e => {
      e.preventDefault(); ok.disabled = true; st.textContent = ''; st.className = 'status';
      try { if (await onSubmit()) dlg.close(); }
      catch (err) { st.textContent = errText(err); st.className = 'status error'; }
      ok.disabled = false;
    };
    return { dlg, status: st };
  }

  function expenseForm(host, tx) {
    const f = {
      description: el('input', { required: '', maxlength: '200', value: tx ? tx.description : '' }),
      amount: el('input', { type: 'text', inputmode: 'decimal', required: '', value: tx ? String(num(tx.amount)) : '', placeholder: 'ex. 45,500' }),
      currency: currencySelect(tx && tx.currency),
      rate: el('input', { type: 'text', inputmode: 'decimal', value: tx ? String(tx.fx_rate == null ? '' : num(tx.fx_rate)) : '1' }),
      date: el('input', { type: 'date', required: '', value: tx ? tx.tx_date : todayISO() }),
      category: el('select', {}, EXPENSE_CATS.map(c => el('option', { value: c }, CATS[c]))),
      comment: el('textarea', { rows: '2', maxlength: '1000' }, tx && tx.comment || ''),
      file: el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf' })
    };
    f.category.value = tx ? tx.category : 'outils';
    const base = data.settings.base_currency;
    const rateLabel = el('label', {}, 'Taux vers ' + base + ' (1 unité = ? ' + base + ')', f.rate);
    const syncRate = () => { const same = f.currency.value === base; rateLabel.hidden = same; if (same) f.rate.value = '1'; else if (!tx || f.currency.value !== tx.currency) f.rate.value = rateFor(f.currency.value); };
    f.currency.onchange = syncRate; syncRate();
    const keep = tx && tx.receipt_path ? el('p', { class: 'sub' }, 'Justificatif actuel conservé si aucun nouveau fichier n’est choisi.') : '';
    sheet(tx ? 'Modifier la dépense' : 'Nouvelle dépense', el('div', {},
      el('label', {}, 'Description', f.description),
      el('div', { class: 'grid2' }, el('label', {}, 'Montant', f.amount), el('label', {}, 'Devise', f.currency)),
      rateLabel,
      el('div', { class: 'grid2' }, el('label', {}, 'Date', f.date), el('label', {}, 'Catégorie', f.category)),
      el('label', {}, 'Commentaire (facultatif)', f.comment),
      el('label', {}, 'Justificatif (facultatif · image ou PDF, 5 Mo max)', f.file), keep), async () => {
      const description = f.description.value.trim(), amount = parseAmount(f.amount.value), cur = f.currency.value;
      const rate = cur === base ? 1 : parseAmount(f.rate.value);
      if (description.length < 2) throw new Error('Indiquez une description (2 caractères au moins).');
      if (!(amount > 0) || amount >= 1e8) throw new Error('Montant invalide : saisissez un nombre positif, par exemple 45,500.');
      if (!(rate > 0)) throw new Error('Taux de conversion invalide : indiquez combien vaut 1 ' + cur + ' en ' + base + '.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) throw new Error('Date invalide.');
      const file = f.file.files && f.file.files[0];
      if (file && file.size > 5 * 1024 * 1024) throw new Error('Justificatif trop lourd (5 Mo maximum).');
      // doublon probable : même date, même montant, même description
      const dup = data.tx.find(t => t.source === 'manual' && (!tx || t.id !== tx.id) && t.tx_date === f.date.value && num(t.amount) === amount && t.currency === cur && t.description.trim().toLowerCase() === description.toLowerCase());
      if (dup && !(await confirm('Dépense déjà enregistrée ?', 'Une dépense identique existe déjà le ' + fmtDay(dup.tx_date) + ' (' + money(amount, cur) + '). L’enregistrer quand même ?', 'Enregistrer quand même'))) return false;
      let receipt = tx ? tx.receipt_path : null;
      if (file) {
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
        const path = f.date.value.slice(0, 7) + '/' + crypto.randomUUID() + '.' + ext;
        const up = await db.storage.from('finance-receipts').upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw new Error('Envoi du justificatif impossible : ' + up.error.message);
        if (receipt) db.storage.from('finance-receipts').remove([receipt]).then(() => {});
        receipt = path;
      }
      const row = { tx_date: f.date.value, description, category: f.category.value, tx_type: 'variable', amount, currency: cur, base_currency: base, fx_rate: rate,
        status: tx ? tx.status : 'confirmed', source: 'manual', comment: f.comment.value.trim() || null, receipt_path: receipt };
      const res = tx ? await db.from('finance_transactions').update(row).eq('id', tx.id) : await db.from('finance_transactions').insert(row);
      if (res.error) throw res.error;
      toast(tx ? 'Dépense modifiée.' : 'Dépense enregistrée.', 'ok');
      await reload(host, false);
      return true;
    }, tx ? 'Enregistrer' : 'Ajouter la dépense');
  }

  async function removeTx(host, t) {
    if (!(await confirm('Supprimer cette transaction ?', t.description + ' · ' + money(t.amount, t.currency) + ' du ' + fmtDay(t.tx_date) + '. Cette action est irréversible.', 'Supprimer'))) return;
    const { error } = await db.from('finance_transactions').delete().eq('id', t.id);
    if (error) { toast(errText(error), 'error'); return; }
    if (t.receipt_path) db.storage.from('finance-receipts').remove([t.receipt_path]).then(() => {});
    toast('Transaction supprimée.', 'ok');
    reload(host, false);
  }

  function confirmPayment(host, t) {
    const base = data.settings.base_currency, same = t.currency === base;
    const rate = el('input', { type: 'text', inputmode: 'decimal', value: same ? '1' : String(t.fx_rate || rateFor(t.currency) || '') });
    const date = el('input', { type: 'date', value: t.tx_date });
    sheet('Confirmer le paiement', el('div', {},
      el('p', {}, t.description + ' · ' + money(t.amount, t.currency) + ' · échéance du ' + fmtDay(t.tx_date)),
      el('label', {}, 'Date du paiement', date),
      same ? '' : el('label', {}, 'Taux appliqué (1 ' + t.currency + ' = ? ' + base + ')', rate)), async () => {
      const r = same ? 1 : parseAmount(rate.value);
      if (!(r > 0)) throw new Error('Taux de conversion invalide.');
      const { error } = await db.from('finance_transactions').update({ status: 'confirmed', fx_rate: r, base_currency: base, tx_date: date.value || t.tx_date }).eq('id', t.id);
      if (error) throw error;
      toast('Paiement confirmé.', 'ok'); await reload(host, false); return true;
    }, 'Confirmer');
  }

  async function openReceipt(path) {
    const { data: d, error } = await db.storage.from('finance-receipts').createSignedUrl(path, 120);
    if (error) { toast('Justificatif introuvable : ' + error.message, 'error'); return; }
    window.open(d.signedUrl, '_blank', 'noopener');
  }

  // ---------- Charges fixes ----------
  function recurringView(host) {
    const add = el('button', { type: 'button', class: 'btn primary sm' }, '+ Nouvelle charge fixe');
    add.onclick = () => recurringForm(host, null);
    const head = el('div', { class: 'toolbar' }, add, el('span', { class: 'sub' }, 'Les échéances arrivées à date sont créées automatiquement « non payées » ; confirmez-les dans Transactions.'));
    if (!data.recurring.length) return el('div', {}, head, el('div', { class: 'empty' }, el('strong', {}, 'Aucune charge fixe'), 'Ajoutez vos abonnements et dépenses récurrentes.'));
    const rows = data.recurring.map(r => {
      const e = el('button', { type: 'button', class: 'btn ghost sm' }, 'Modifier'); e.onclick = () => recurringForm(host, r);
      const tg = el('button', { type: 'button', class: 'btn ghost sm' }, r.is_active ? 'Désactiver' : 'Activer');
      tg.onclick = async () => { const { error } = await db.from('finance_recurring').update({ is_active: !r.is_active }).eq('id', r.id); if (error) return toast(errText(error), 'error'); toast(r.is_active ? 'Charge désactivée.' : 'Charge activée.', 'ok'); reload(host, true); };
      const d = el('button', { type: 'button', class: 'btn ghost sm warn' }, 'Supprimer');
      d.onclick = async () => {
        if (!(await confirm('Supprimer cette charge fixe ?', r.name + ' : les échéances déjà créées restent dans les transactions.', 'Supprimer'))) return;
        const { error } = await db.from('finance_recurring').delete().eq('id', r.id); if (error) return toast(errText(error), 'error');
        toast('Charge supprimée.', 'ok'); reload(host, false);
      };
      return el('tr', {}, el('td', {}, r.name), el('td', {}, CATS[r.category]), el('td', { class: 'fin-debit num' }, money(r.amount, r.currency)),
        el('td', {}, FREQ[r.frequency]), el('td', {}, fmtDay(r.start_date)), el('td', {}, fmtDay(r.next_due)),
        el('td', {}, el('span', { class: 'badge ' + (r.is_active ? 'status-active' : 'status-inactive') }, r.is_active ? 'Active' : 'Inactive')),
        el('td', {}, el('div', { class: 'row-actions' }, e, tg, d)));
    });
    return el('div', {}, head, el('div', { class: 'table-wrap' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Dépense', 'Catégorie', 'Montant', 'Fréquence', 'Début', 'Prochaine échéance', 'Statut', 'Actions'].map(h => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, rows))));
  }

  function recurringForm(host, r) {
    const f = {
      name: el('input', { required: '', maxlength: '120', value: r ? r.name : '' }),
      amount: el('input', { type: 'text', inputmode: 'decimal', value: r ? String(num(r.amount)) : '' }),
      currency: currencySelect(r && r.currency),
      category: el('select', {}, EXPENSE_CATS.map(c => el('option', { value: c }, CATS[c]))),
      frequency: el('select', {}, Object.entries(FREQ).map(([k, v]) => el('option', { value: k }, v))),
      start: el('input', { type: 'date', value: r ? r.start_date : todayISO() }),
      next: el('input', { type: 'date', value: r ? r.next_due : todayISO() }),
      active: el('input', { type: 'checkbox' })
    };
    f.category.value = r ? r.category : 'outils'; f.frequency.value = r ? r.frequency : 'monthly'; f.active.checked = r ? r.is_active : true;
    if (!r) f.start.onchange = () => { f.next.value = f.start.value; };
    sheet(r ? 'Modifier la charge fixe' : 'Nouvelle charge fixe', el('div', {},
      el('label', {}, 'Nom de la dépense', f.name),
      el('div', { class: 'grid2' }, el('label', {}, 'Montant', f.amount), el('label', {}, 'Devise', f.currency)),
      el('div', { class: 'grid2' }, el('label', {}, 'Catégorie', f.category), el('label', {}, 'Fréquence', f.frequency)),
      el('div', { class: 'grid2' }, el('label', {}, 'Date de début', f.start), el('label', {}, 'Prochaine échéance', f.next)),
      el('label', { class: 'check' }, f.active, ' Active')), async () => {
      const name = f.name.value.trim(), amount = parseAmount(f.amount.value);
      if (name.length < 2) throw new Error('Indiquez le nom de la dépense.');
      if (!(amount > 0) || amount >= 1e8) throw new Error('Montant invalide : saisissez un nombre positif.');
      if (!f.start.value || !f.next.value) throw new Error('Indiquez la date de début et la prochaine échéance.');
      if (f.next.value < f.start.value) throw new Error('La prochaine échéance doit être postérieure à la date de début.');
      if (!r && data.recurring.some(x => x.name.trim().toLowerCase() === name.toLowerCase())
          && !(await confirm('Charge déjà existante ?', 'Une charge fixe « ' + name + ' » existe déjà. La créer quand même ?', 'Créer quand même'))) return false;
      const row = { name, amount, currency: f.currency.value, category: f.category.value, frequency: f.frequency.value, start_date: f.start.value, next_due: f.next.value, is_active: f.active.checked };
      if (r && f.start.value < r.start_date && row.next_due > f.start.value) row.next_due = f.start.value;
      const res = r ? await db.from('finance_recurring').update(row).eq('id', r.id) : await db.from('finance_recurring').insert(row);
      if (res.error) throw res.error;
      toast(r ? 'Charge fixe modifiée.' : 'Charge fixe ajoutée.', 'ok');
      await reload(host, true); // génère les échéances arrivées à date
      return true;
    });
  }

  // ---------- Réglages : devise de référence et taux ----------
  function settingsView(host) {
    const s = data.settings, base = el('select', { 'aria-label': 'Devise de référence' }, [...new Set([s.base_currency].concat(CURRENCIES))].map(c => el('option', { value: c }, c)));
    base.value = s.base_currency;
    const used = [...new Set(CURRENCIES.concat(Object.keys(s.rates || {}).filter(c => /^[A-Z]{3}$/.test(c)), data.tx.map(t => t.currency), data.recurring.map(r => r.currency)))];
    const inputs = {};
    const list = el('div', { class: 'grid2' });
    const paint = () => {
      list.replaceChildren(...used.filter(c => c !== base.value).map(c => {
        inputs[c] = inputs[c] || el('input', { type: 'text', inputmode: 'decimal', value: (s.rates || {})[c] != null ? String(s.rates[c]) : '', placeholder: 'non renseigné' });
        return el('label', {}, '1 ' + c + ' = ? ' + base.value, inputs[c]);
      }));
    };
    base.onchange = paint; paint();
    const st = el('p', { class: 'status', role: 'status' });
    const save = el('button', { type: 'button', class: 'btn primary' }, 'Enregistrer les réglages');
    save.onclick = async () => {
      st.textContent = ''; st.className = 'status';
      const rates = (s.rates || {})._sans_don ? { _sans_don: s.rates._sans_don } : {}; // dons supprimés : conservés
      for (const c of used) {
        if (c === base.value || !inputs[c] || !inputs[c].value.trim()) continue;
        const v = parseAmount(inputs[c].value);
        if (!(v > 0)) { st.textContent = 'Taux invalide pour ' + c + '.'; st.className = 'status error'; return; }
        rates[c] = v;
      }
      if (base.value !== s.base_currency && !(await confirm('Changer la devise de référence ?', 'Les transactions déjà enregistrées gardent leur devise de référence et leur taux d’origine : elles ne seront plus comptées dans les totaux en ' + base.value + '. Continuer ?', 'Changer'))) return;
      save.disabled = true;
      const { error } = await db.from('finance_settings').update({ base_currency: base.value, rates }).eq('id', 1);
      save.disabled = false;
      if (error) { st.textContent = errText(error); st.className = 'status error'; return; }
      toast('Réglages enregistrés.', 'ok'); reload(host, true);
    };
    return el('section', { class: 'card' }, el('h3', {}, 'Devise de référence et taux de conversion'),
      el('p', { class: 'sub' }, 'Les totaux sont calculés dans la devise de référence. Chaque transaction garde le taux appliqué au moment de sa saisie ou de son paiement ; modifier un taux ici ne change pas les transactions passées.'),
      el('label', {}, 'Devise de référence', base), el('h3', { style: 'margin-top:16px' }, 'Taux'), list, st, el('div', { class: 'row-actions' }, save));
  }

  // ---------- Exports ----------
  function exportRows(list, kind) {
    const head = ['Date', 'Description', 'Catégorie', 'Type', 'Crédit', 'Débit', 'Devise', 'Taux', 'Devise de référence', 'Montant (référence)', 'Statut', 'Origine', 'Commentaire'];
    const ORIG = { order: 'Commande', order_refund: 'Remboursement de commande', recurring: 'Charge fixe', manual: 'Saisie manuelle' };
    const rows = list.map(t => [t.tx_date, t.description, isDon(t) ? DON.name : (CATS[t.category] || t.category), isDon(t) ? 'Don' : TYPES[t.tx_type], CREDIT(t) ? num(t.amount) : '', CREDIT(t) ? '' : num(t.amount),
      t.currency, t.fx_rate == null ? '' : num(t.fx_rate), t.base_currency, t.amount_base == null ? '' : (CREDIT(t) ? 1 : -1) * num(t.amount_base), STATUS[t.status], isDon(t) ? 'Don automatique (commande)' : ORIG[t.source], t.comment || '']);
    const name = 'farha-finances-' + (state.period === 'month' ? state.month : state.period === 'year' ? state.year : todayISO());
    let blob;
    if (kind === 'csv') {
      const cell = v => typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/"/g, '""') + '"';
      blob = new Blob(['﻿' + [head].concat(rows).map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    } else blob = xlsx(head, rows);
    const a = el('a', { href: URL.createObjectURL(blob), download: name + '.' + kind });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // Fichier Excel (.xlsx) minimal : une feuille, texte et nombres, sans bibliothèque externe.
  function xlsx(head, rows) {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheetRows = [head].concat(rows).map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => {
      const ref = col(ci) + (ri + 1);
      return typeof v === 'number' ? '<c r="' + ref + '"><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    }).join('') + '</row>').join('');
    const files = {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      'xl/worksheets/sheet1.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sheetRows + '</sheetData></worksheet>'
    };
    return zip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  // Archive ZIP sans compression (format « stored »), suffisante pour un .xlsx.
  function zip(files, type) {
    const enc = new TextEncoder(), crcTable = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const parts = [], central = []; let offset = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    Object.entries(files).forEach(([name, text]) => {
      const nb = enc.encode(name), data = enc.encode(text), c = crc(data);
      const local = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)]);
      parts.push(local, nb, data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nb);
      offset += local.length + nb.length + data.length;
    });
    const csize = central.reduce((a, b) => a + b.length, 0), count = Object.keys(files).length;
    const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(count), ...u16(count), ...u32(csize), ...u32(offset), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type });
  }

  registerRoute('finances', { title: 'Gestion financière', lead: 'Revenus des commandes, charges fixes et variables, bénéfice et exports.', render });
})();
