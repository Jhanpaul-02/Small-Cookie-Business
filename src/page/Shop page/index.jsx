import { useEffect, useRef, useState } from "react";
import cookiesPhoto from "../../assets/cookies-hero.jpg";
import { supabase } from "../../lib/supabase";
import "./styles.css";

function formatPrice(amount) {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export default function ShopPage({ boxQuantities, onQuantityChange }) {
  const [showCheckout, setShowCheckout] = useState(false);
  const [fulfillment, setFulfillment] = useState("");
  const [detailsChecked, setDetailsChecked] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [customerDetails, setCustomerDetails] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [products, setProducts] = useState([]);
  const [isProductsLoading, setIsProductsLoading] = useState(true);
  const [productLoadError, setProductLoadError] = useState("");
  const [savedOrder, setSavedOrder] = useState(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [orderSaveError, setOrderSaveError] = useState("");
  const [bakeEstimate, setBakeEstimate] = useState(null);
  const [isBakeEstimateLoading, setIsBakeEstimateLoading] = useState(false);
  const [bakeEstimateError, setBakeEstimateError] = useState("");

  const selectedProducts = products.filter(
    (product) => (boxQuantities[product.id] ?? 0) > 0,
  );
  const totalBoxes = products.reduce(
    (total, product) => total + (boxQuantities[product.id] ?? 0),
    0,
  );
  const boxTotal = products.reduce(
    (total, product) =>
      total + product.price * (boxQuantities[product.id] ?? 0),
    0,
  );

  const checkoutDialogRef = useRef(null);

  useEffect(() => {
    const dialog = checkoutDialogRef.current;

    if (!dialog) return;

    if (showCheckout && !dialog.open) {
      dialog.showModal();
    } else if (!showCheckout && dialog.open) {
      dialog.close();
    }
  }, [showCheckout]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        const response = await fetch("/api/products", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        setProducts(
          data.map((product) => ({
            ...product,
            price: Number(product.price),
          })),
        );
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Could not load products:", error);
        setProductLoadError("We couldn't load the cookies. Please try again.");
      } finally {
        if (!controller.signal.aborted) {
          setIsProductsLoading(false);
        }
      }
    }

    loadProducts();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    if (totalBoxes === 0) return;

    async function loadBakeEstimate() {
      setIsBakeEstimateLoading(true);
      setBakeEstimate(null);
      setBakeEstimateError("");

      try {
        const response = await fetch(
          `/api/baking-estimate?boxes=${totalBoxes}`,
          { signal: controller.signal },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Could not estimate a bake date.");
        }

        setBakeEstimate(result);
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Could not estimate bake date:", error);
        setBakeEstimateError(
          "We couldn't estimate a bake date. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsBakeEstimateLoading(false);
        }
      }
    }

    loadBakeEstimate();

    return () => controller.abort();
  }, [totalBoxes]);

  function handleCustomerDetailsChange(event) {
    const { name, value } = event.target;

    setCustomerDetails((currentDetails) => ({
      ...currentDetails,
      [name]: value,
    }));
  }
  function handleCheckoutSubmit(event) {
    event.preventDefault();
    setDetailsChecked(true);
  }

  async function handleFinishOrder() {
    setOrderSaveError("");
    setIsSavingOrder(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerDetails.name,
          customerPhone: customerDetails.phone,
          fulfillment,
          deliveryAddress:
            fulfillment === "delivery" ? customerDetails.address : null,
          items: selectedProducts.map((product) => ({
            productId: product.id,
            quantity: boxQuantities[product.id],
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not save the order.");
      }

      setSavedOrder({ ...result, totalBoxes });
      setOrderConfirmed(true);

      selectedProducts.forEach((product) => {
        onQuantityChange(product.id, -(boxQuantities[product.id] ?? 0));
      });
    } catch (error) {
      console.error("Could not save order:", error);
      setOrderSaveError("Could not save your order. Please try again.");
    } finally {
      setIsSavingOrder(false);
    }
  }

  const displayedTotalBoxes = savedOrder?.totalBoxes ?? totalBoxes;
  const displayedTotal = savedOrder ? Number(savedOrder.total) : boxTotal;
  return (
    <section className="shop-page" id="cookies" aria-labelledby="shop-heading">
      <div className="shop-page__inner">
        <div className="shop-page__intro">
          <h2 id="shop-heading">A box of your favorites.</h2>
          <p>
            Mix, match, and make it yours. Every cookie is baked fresh for your
            order.
          </p>
        </div>

        <p className="shop-page__batch">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="8.5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M12 7v5l3 2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>
            Next batch: <strong>coming soon</strong>
          </span>
        </p>
      </div>

      <div className="shop-page__content">
        <div className="shop-products" aria-label="Cookie boxes">
          {isProductsLoading ? (
            <p role="status">Loading products...</p>
          ) : productLoadError ? (
            <p role="alert">{productLoadError}</p>
          ) : products.length === 0 ? (
            <p>No products are available right now.</p>
          ) : (
            products.map((product) => {
              const quantity = boxQuantities[product.id] ?? 0;
              const productImageUrl = product.imagePath
                ? supabase.storage
                    .from("product-images")
                    .getPublicUrl(product.imagePath).data.publicUrl
                : cookiesPhoto;

              return (
                <article className="shop-product" key={product.id}>
                  <div
                    className={
                      product.imagePath
                        ? "shop-product__visual"
                        : `shop-product__visual shop-product__visual--${product.style}`
                    }
                  >
                    <img
                      src={productImageUrl}
                      alt={product.imagePath ? product.name : ""}
                    />
                    <span>SMALL BATCH</span>
                  </div>
                  <div className="shop-product__details">
                    <h3>{product.name}</h3>
                    <p>{product.description}</p>
                    <div className="shop-product__purchase">
                      <div className="shop-product__price">
                        <strong>{formatPrice(product.price)}</strong>
                        <span>per box</span>
                      </div>
                      <div
                        className="shop-product__quantity"
                        role="group"
                        aria-label={`${product.name} box quantity`}
                      >
                        <button
                          type="button"
                          aria-label={`Remove one box of ${product.name}`}
                          onClick={() => onQuantityChange(product.id, -1)}
                          disabled={quantity === 0}
                        >
                          −
                        </button>
                        <span aria-live="polite">{quantity}</span>
                        <button
                          type="button"
                          aria-label={`Add one box of ${product.name}`}
                          onClick={() => onQuantityChange(product.id, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <aside className="cookie-box" aria-labelledby="cookie-box-heading">
          <div className="cookie-box__heading">
            <h3 id="cookie-box-heading">Your cookie box</h3>
            <span aria-live="polite">
              {totalBoxes} {totalBoxes === 1 ? "box" : "boxes"}
            </span>
          </div>
          {selectedProducts.length === 0 ? (
            <div className="cookie-box__empty">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 8.5h14l1 11H4l1-11Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 8.5V6a3 3 0 0 1 6 0v2.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <strong>Your box is waiting.</strong>
              <p>Your selected boxes will appear here.</p>
            </div>
          ) : (
            <div className="cookie-box__items" aria-live="polite">
              {selectedProducts.map((product) => {
                const quantity = boxQuantities[product.id] ?? 0;

                return (
                  <div className="cookie-box__item" key={product.id}>
                    <div>
                      <strong>{product.name}</strong>
                      <small>
                        {quantity} {quantity === 1 ? "box" : "boxes"} ×{" "}
                        {formatPrice(product.price)} per box
                      </small>
                    </div>
                    <strong>{formatPrice(product.price * quantity)}</strong>
                  </div>
                );
              })}
            </div>
          )}
          <div className="cookie-box__total" aria-live="polite">
            <span>Box total</span>
            <strong>{formatPrice(boxTotal)}</strong>
          </div>
          <p className="cookie-box__note">All products are sold by the box.</p>
          <button
            className="cookie-box__checkout"
            type="button"
            disabled={totalBoxes === 0}
            onClick={() => {
              setDetailsChecked(false);
              setOrderConfirmed(false);
              setSavedOrder(null);
              setOrderSaveError("");
              setShowCheckout(true);
            }}
          >
            Checkout <span aria-hidden="true">→</span>
          </button>
        </aside>
      </div>
      <dialog
        ref={checkoutDialogRef}
        className="checkout-preview"
        aria-labelledby="checkout-heading"
        onClose={() => setShowCheckout(false)}
      >
        <h2 id="checkout-heading">Review your order</h2>
        <p>
          You selected {displayedTotalBoxes}{" "}
          {displayedTotalBoxes === 1 ? "box" : "boxes"}.
        </p>
        <p>
          Your total is <strong>{formatPrice(displayedTotal)}</strong>.
        </p>
        <div hidden={detailsChecked}>
          <h3>Your details</h3>
          <form
            className="checkout-form"
            onSubmit={handleCheckoutSubmit}
            onChange={() => setDetailsChecked(false)}
          >
            <div className="checkout-fields">
              <label htmlFor="checkout-name">Your name</label>
              <input
                id="checkout-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Name for the order"
                name="name"
                value={customerDetails.name}
                onChange={handleCustomerDetailsChange}
              />

              <label htmlFor="checkout-phone">Phone number</label>
              <input
                id="checkout-phone"
                type="tel"
                required
                autoComplete="tel"
                placeholder="Your contact number"
                name="phone"
                value={customerDetails.phone}
                onChange={handleCustomerDetailsChange}
              />

              <label htmlFor="fulfillment-method">Pickup or delivery</label>
              <select
                id="fulfillment-method"
                required
                value={fulfillment}
                onChange={(event) => setFulfillment(event.target.value)}
              >
                <option value="">Choose one</option>
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>

              <p>
                <strong>Estimated bake and delivery date:</strong>{" "}
                {totalBoxes === 0
                  ? "Add boxes to see an estimate"
                  : isBakeEstimateLoading
                    ? "Calculating..."
                    : bakeEstimateError
                      ? "Unavailable"
                      : (bakeEstimate?.estimatedDate ?? "Unavailable")}
              </p>

              {bakeEstimate?.requiresBakerReview && (
                <p role="status">
                  Orders over 20 boxes need baker confirmation. This date is an
                  estimate.
                </p>
              )}

              {fulfillment === "delivery" && (
                <>
                  <label htmlFor="delivery-address">Delivery address</label>
                  <textarea
                    id="delivery-address"
                    rows="3"
                    required
                    placeholder="Where should we deliver your box?"
                    name="address"
                    value={customerDetails.address}
                    onChange={handleCustomerDetailsChange}
                  />
                </>
              )}
            </div>
            <p>
              Payment method: <strong>GCash</strong>. Payment is not connected
              yet.
            </p>
            <button
              type="submit"
              disabled={
                totalBoxes === 0 ||
                isBakeEstimateLoading ||
                Boolean(bakeEstimateError) ||
                !bakeEstimate
              }
            >
              Continue to payment →
            </button>
          </form>
        </div>

        {detailsChecked && (
          <section
            className="payment-preview"
            aria-labelledby="payment-heading"
          >
            {orderConfirmed ? (
              <>
                <h3 id="payment-heading">Order received</h3>
                <p>
                  <strong>Order reference:</strong> {savedOrder?.id}
                </p>
                <p>Payment is still unpaid. No payment was taken.</p>
                <p>
                  <strong>Name:</strong> {customerDetails.name}
                </p>
                <p>
                  <strong>Phone:</strong> {customerDetails.phone}
                </p>
                <p>
                  <strong>Handoff:</strong>{" "}
                  {fulfillment === "pickup" ? "Pickup" : "Delivery"}
                </p>
                {fulfillment === "delivery" && (
                  <p>
                    <strong>Delivery address:</strong> {customerDetails.address}
                  </p>
                )}
                <p>
                  <strong>Bake and delivery date:</strong>{" "}
                  {savedOrder?.scheduledDate}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowCheckout(false);
                    setDetailsChecked(false);
                    setOrderConfirmed(false);
                  }}
                >
                  Back to cookies
                </button>
              </>
            ) : (
              <>
                <h3 id="payment-heading">GCash payment (demo)</h3>
                {orderSaveError && <p role="alert">{orderSaveError}</p>}
                Amount due: <strong>{formatPrice(displayedTotal)}</strong>
                <strong>Estimated bake and delivery date:</strong>{" "}
                {bakeEstimate?.estimatedDate ?? "Unavailable"}
                {bakeEstimate?.requiresBakerReview && (
                  <p role="status">
                    Orders over 20 boxes need baker confirmation. This date is
                    an estimate.
                  </p>
                )}
                <p>
                  This demo does not take payment. Secure GCash instructions
                  will go here when payment is connected.
                </p>
                <button type="button" onClick={() => setDetailsChecked(false)}>
                  Back to details
                </button>
                <button
                  type="button"
                  onClick={handleFinishOrder}
                  disabled={isSavingOrder}
                >
                  {isSavingOrder ? "Saving order..." : "Place demo order"}
                </button>
              </>
            )}
          </section>
        )}
        {!orderConfirmed && (
          <button type="button" onClick={() => setShowCheckout(false)}>
            Back to cookies
          </button>
        )}
      </dialog>
    </section>
  );
}
