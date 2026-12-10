import { useState } from "react";
import {
  BadgePercent,
  ChevronDown,
  Headset,
  ShieldCheck,
  Truck,
} from "lucide-react";

import "./ShopInfoSections.css";

export default function ShopInfoSections() {
  const [openOffer, setOpenOffer] = useState(3);
  const [openFaq, setOpenFaq] = useState(0);

  const offers = [
    [BadgePercent, "Exclusive Offers", "Stay online to be alerted with all the latest exclusivities."],
    [Truck, "Quick delivery", "Free delivery for SIMs, packs and all internet products."],
    [Headset, "After sales service", "All our products are under warranty, and we offer 24/7 support on our chat."],
    [ShieldCheck, "Secure payment", "Enjoy the secure shopping experience with many payment options."],
  ];

  const faqs = [
    [
      "What are the benefits of 5G?",
      "Ultra-fast speeds reaching up to 1 Gbps — as much as 10 times faster than 4G in optimal conditions.\nUltra-low latency for instant response (ideal for video calls, gaming, AR and VR), plus the ability to connect far more devices at once without any loss of quality.",
    ],
    [
      "When and how is 5G being rolled out?",
      "5G is being rolled out progressively. Coverage is expanding over time, so availability may vary depending on your area.",
    ],
    [
      "How do I know if my phone is compatible?",
      "Check your phone specifications to confirm that it supports 5G, then verify that 5G coverage is available in your area.",
    ],
  ];

  return (
    <div className="shop-info-sections">
      <section className="shop-info-offers">
        <h2>What we offer for you</h2>
        <div className="shop-info-accordion">
          {offers.map(([Icon, title, description], index) => (
            <div className="shop-info-item" key={title}>
              <button
                type="button"
                aria-expanded={openOffer === index}
                onClick={() => setOpenOffer(openOffer === index ? -1 : index)}
              >
                <Icon className="shop-info-icon" size={15} />
                <strong>{title}</strong>
                <ChevronDown size={15} className={openOffer === index ? "rotated" : ""} />
              </button>
              {openOffer === index && (
                <div className="shop-info-content">
                  <p>{description}</p>
                  {index === 3 && (
                    <span className="shop-payment-marks">
                      VISA&nbsp;&nbsp; · &nbsp;&nbsp;Mastercard&nbsp;&nbsp; · &nbsp;&nbsp;AMEX
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="shop-info-faq">
        <h2>FAQs</h2>
        <div className="shop-info-accordion">
          {faqs.map(([question, answer], index) => (
            <div className="shop-info-item shop-faq-item" key={question}>
              <button
                type="button"
                aria-expanded={openFaq === index}
                onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
              >
                <strong>{question}</strong>
                <span className={openFaq === index ? "open" : ""}>
                  {openFaq === index ? "−" : "+"}
                </span>
              </button>
              {openFaq === index && <p>{answer}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
