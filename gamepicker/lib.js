// Pure helpers shared by the shop page and the tests (no DOM here).
const Lib = {
  money(amount, currency) {
    return `${Number(amount || 0).toLocaleString('en-US')} ${currency || 'د.ع'}`;
  },

  // Remote covers are often multi-MB; the proxy sends a small webp instead.
  // Uploaded covers are already compressed and served from this site.
  thumb(url) {
    if (!url) return '';
    if (!/^https?:\/\//i.test(url) || url.includes('wsrv.nl')) return url;
    return `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=480&h=640&fit=cover&output=webp&q=72`;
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
};

if (typeof module !== 'undefined' && module.exports) module.exports = Lib;
