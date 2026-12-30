import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LEGAL_SEO, PRIVACY_SEO } from '../../core/seo/seo.config';
import { ActivatedRoute, RouterLink } from '@angular/router';

type LegalPageKey = 'privacy' | 'legal';
interface LegalSection { heading: string; paragraphs: string[]; }

const privacySections: LegalSection[] = [
  {
    heading: 'Who operates this website?',
    paragraphs: [
      'KORA is a brand owned by Talha Store (شركة طلحة ستور للتوريدات الرياضية), an Egyptian single-person limited liability company. Registered business address: 111 Haroun Street, off Midan El-Mesaha, Room 11, Dokki, Giza, Egypt.',
      'For privacy questions, requests to access or correct personal information, or to withdraw newsletter consent, please email info@korafc.com.',
    ],
  },
  {
    heading: 'Information we collect',
    paragraphs: [
      'When you send a contact enquiry, we process the name, email address, and message you submit so we can respond.',
      'When you request an order return or exchange, we process the order reference, selected item quantities, reason, messages and optional evidence photos to review the request. Please upload only product evidence, not identity documents or unrelated personal information.',
      'When you request the KORA newsletter, we process your email address and your choice to subscribe. Our mailing service may also record subscription confirmations, delivery information, and unsubscribes.',
      'As with most websites, technical service providers may process IP addresses, browser details, request times, security-verification information, and server logs needed to operate and protect the website.',
    ],
  },
  {
    heading: 'Why we use your information',
    paragraphs: [
      'We use contact details to answer enquiries and communicate about requests you send us. We use email addresses for marketing only when you actively opt in to the newsletter or explicitly request a cart reminder.',
      'We use security-related technical information to keep the site available, prevent abuse, and verify that form submissions are legitimate. We do not use the contact form as an automatic newsletter signup.',
    ],
  },
  {
    heading: 'Newsletter and your choices',
    paragraphs: [
      'KORA uses Brevo to manage newsletter subscriptions and send emails about products, launches, and promotions. The signup uses a double opt-in process: you must confirm your email address before being added to the mailing list.',
      'You can withdraw your newsletter consent at any time using the unsubscribe link in a marketing email or by contacting info@korafc.com. Withdrawing consent does not affect processing that occurred before withdrawal.',
    ],
  },
  {
    heading: 'Optional saved-cart reminders',
    paragraphs: [
      'If you explicitly request a reminder, we process your email address, cart item identifiers, language, consent time and delivery status to send one requested email through Brevo approximately two hours later. We do not add you to the newsletter or reserve stock. The private link expires after seven days.',
      'We cancel pending reminders when a matching order is placed or you opt out. You can stop future reminders from your cart or the link in the email. We remove the stored email address and cart contents when no longer needed, at the latest after seven days, keep consent and delivery records for up to 90 days, and keep a keyed, pseudonymous email identifier to honour opt-outs.',
    ],
  },
  {
    heading: 'Service providers and international processing',
    paragraphs: [
      'Website hosting is provided through Hostinger. Cloudflare Turnstile helps detect automated submissions. Brevo processes newsletter subscription details and transactional order and return email delivery information. The Chakra Petch font is served directly from our website.',
      'These providers may handle data in countries outside Egypt. Their applicable processing terms, safeguards, and locations should be considered as part of KORA’s privacy compliance review.',
    ],
  },
  {
    heading: 'Cookies and similar technologies',
    paragraphs: [
      'Essential storage supports security, shopping cart, saved-cart reminder credentials and order tracking. Where optional Google Analytics 4 is enabled, it is loaded only after you choose Allow analytics. We use it to measure page visits, product interactions, checkout, confirmed orders and successful contact or newsletter requests. Analytics may use cookies, device and browser information, approximate location and a pseudonymous identifier. We do not intentionally send contact details, payment details, order-access tokens or form contents to analytics.',
      'Analytics is optional and is not required for shopping or contacting us. You can decline or change your choice with the Analytics settings control. Google processes analytics information; see https://policies.google.com/privacy. Advertising signals and personalization are disabled in our website integration. International processing and retention settings should be reviewed before activation.',
    ],
  },
  {
    heading: 'How long information is kept',
    paragraphs: [
      'We retain enquiry information for as long as reasonably needed to handle correspondence and meet applicable legal obligations. Newsletter subscription data is retained while you remain subscribed, subject to necessary records of consent, unsubscribes, and applicable requirements.',
      'Hosting, security, and email-service providers may apply their own technical log retention periods. Exact retention schedules should be confirmed against KORA’s operational practices.',
    ],
  },
  {
    heading: 'Your privacy requests',
    paragraphs: [
      'You may contact us to ask what information we hold about you, request corrections or deletion where applicable, object to certain uses, or withdraw marketing consent. We will consider requests under the laws applicable to KORA and the specific processing.',
      'For requests or questions, email info@korafc.com. We may need to verify your identity before disclosing or changing information.',
    ],
  },
  {
    heading: 'Updates',
    paragraphs: [
      'We may update this notice if our services, data practices, or legal obligations change. The latest version will be available on this page.',
    ],
  },
];

const legalSections: LegalSection[] = [
  {
    heading: 'Brand and operating company',
    paragraphs: [
      'KORA is a brand owned by Talha Store (شركة طلحة ستور للتوريدات الرياضية), an Egyptian single-person limited liability company.',
      'KORA is a brand name, not a separate German-registered company.',
    ],
  },
  {
    heading: 'Business address',
    paragraphs: [
      '111 Haroun Street, off Midan El-Mesaha, Room 11, Dokki, Giza, Arab Republic of Egypt.',
    ],
  },
  {
    heading: 'Contact',
    paragraphs: [
      'Email: info@korafc.com',
      'Egypt office telephone: +20 102 013 8899',
    ],
  },
  {
    heading: 'Business activity',
    paragraphs: [
      'Sports supplies and sporting-goods business. The supplied Egyptian Tax Authority document describes retail sale of sporting goods in specialized stores.',
    ],
  },
  {
    heading: 'Company records',
    paragraphs: [
      'Additional commercial registration and tax identifiers have not been displayed here pending verification of which details are required for public disclosure.',
    ],
  },
];

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './legal-page.component.html',
  styleUrl: './legal-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPageComponent {
  private readonly route = inject(ActivatedRoute);
  readonly page: LegalPageKey = this.route.snapshot.data['page'] === 'privacy' ? 'privacy' : 'legal';
  readonly heading = this.page === 'privacy' ? 'Privacy Policy' : 'Legal Information';
  readonly sections = this.page === 'privacy' ? privacySections : legalSections;
  readonly description = (this.page === 'privacy' ? PRIVACY_SEO : LEGAL_SEO).description;
}
