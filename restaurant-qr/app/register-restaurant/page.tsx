import Link from "next/link";
import RestaurantRegistrationForm from "./RestaurantRegistrationForm";

export default function RegisterRestaurantPage() {
  return <main className="platform-public-page">
    <header><Link href="/" className="platform-wordmark">Himalayan <span>for restaurants</span></Link><Link href="/platform/login">Platform owner sign in</Link></header>
    <section className="platform-form-layout">
      <div className="platform-form-intro"><p className="platform-eyebrow">JOIN OUR RESTAURANT NETWORK</p><h1>Bring your restaurant online.</h1><p>Request a private ordering workspace for your restaurant. Our team reviews each application before activation.</p></div>
      <RestaurantRegistrationForm />
    </section>
  </main>;
}
