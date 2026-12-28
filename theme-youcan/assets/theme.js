/**
 * The parts of a YouCan store that can't work with plain forms.
 * Cart and upsell actions go through youcanjs (https://github.com/youcan-shop/youcan-js),
 * loaded before this file in `snippets/head.liquid`.
 *
 * - the order form lives in `assets/commande.js`
 * - <cart-items>     cart quantities and removal
 * - <upsell-offer>   post-purchase upsell answer
 * - <address-fields> country and region selects of customer addresses
 */

const strings = window.theme?.strings ?? {};

class CartItems extends HTMLElement {
  connectedCallback() {
    this.addEventListener("change", (event) => {
      const input = event.target.closest("[data-quantity]");
      if (!input) return;
      const quantity = Number(input.value);
      const { item, variant } = input.dataset;
      this.update(() =>
        quantity > 0
          ? youcanjs.cart.updateItem({ cartItemId: item, productVariantId: variant, quantity })
          : youcanjs.cart.removeItem({ cartItemId: item, productVariantId: variant }),
      );
    });

    this.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      // Bundles list all their items: "id1,id2" and "variant1,variant2".
      const items = button.dataset.item.split(",");
      const variants = button.dataset.variant.split(",");
      this.update(async () => {
        for (const [index, cartItemId] of items.entries()) {
          await youcanjs.cart.removeItem({ cartItemId, productVariantId: variants[index] });
        }
      });
    });
  }

  /** Runs a cart change, then reloads the page to render the new cart. */
  async update(change) {
    this.setAttribute("aria-busy", "true");
    try {
      await change();
    } catch (e) {
      alert(e?.message || strings.error);
    }
    window.location.reload();
  }
}

class UpsellOffer extends HTMLElement {
  connectedCallback() {
    this.addEventListener("click", async (event) => {
      const button = event.target.closest("button[value]");
      if (!button) return;
      this.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await youcanjs.upsell.answer({
          answer: button.value,
          product_offers: JSON.parse(this.querySelector("[data-offers]").textContent || "{}"),
          order_id: this.dataset.orderId,
          upsell_id: this.dataset.upsellId,
        });
        window.location.reload();
      } catch {
        window.location.href = `${window.youcan?.routes?.root ?? "/"}checkout/thankyou`;
      }
    });
  }
}

class AddressFields extends HTMLElement {
  async connectedCallback() {
    this.country = this.querySelector("[data-country-select]");
    this.region = this.querySelector("[data-region-select]");
    this.country.addEventListener("change", () => this.loadRegions());

    const { countries = [] } = (await youcanjs.misc.getStoreMarketCountries().catch(() => null)) ?? {};
    if (!countries.length) return;
    const current = this.dataset.country || countries[0].code;
    this.country.replaceChildren(...countries.map(({ code, name }) => new Option(name, code, false, code === current)));
    this.loadRegions(this.dataset.region);
  }

  async loadRegions(selected = "") {
    const { states = [] } = (await youcanjs.misc.getCountryRegions(this.country.value, document.documentElement.lang).catch(() => null)) ?? {};
    // Disabled rather than hidden when the country has no regions, so the fields below don't move.
    this.region.disabled = states.length === 0;
    this.region.replaceChildren(...states.map(({ name }) => new Option(name, name, false, name === selected)));
  }
}

customElements.define("cart-items", CartItems);
customElements.define("upsell-offer", UpsellOffer);
customElements.define("address-fields", AddressFields);
