// Pure helpers shared by the shop page and the tests (no DOM here).
const Lib = {
  money(amount, currency) {
    return `${Number(amount || 0).toLocaleString('en-US')} ${currency || 'د.ع'}`;
  },

  cartLines(cart, games) {
    return games
      .filter((game) => cart[game.id] > 0)
      .map((game) => ({
        ...game,
        qty: cart[game.id],
        lineTotal: game.price * cart[game.id],
      }));
  },

  cartTotal(cart, games) {
    return this.cartLines(cart, games).reduce((sum, line) => sum + line.lineTotal, 0);
  },

  orderText(cart, games, settings, customer, phone) {
    const lines = this.cartLines(cart, games);
    if (!lines.length) return '';

    const name = (customer || '').trim();
    const contact = (phone || '').trim();
    const head = [`طلب جديد من ${settings.name || 'المحل'}`];
    if (name) head.push(`الزبون: ${name}`);
    if (contact) head.push(`الهاتف: ${contact}`);

    return [
      ...head,
      '',
      ...lines.map((line) => `• ${line.title} × ${line.qty} = ${this.money(line.lineTotal, settings.currency)}`),
      '',
      `المجموع: ${this.money(this.cartTotal(cart, games), settings.currency)}`,
    ].join('\n');
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = Lib;
