// English source dictionary. Every other language file must match this shape exactly.
// Placeholders in {braces} are filled at render time. Keep brand names, stock IDs and slugs untranslated.

const en = {
  meta: {
    siteName: 'Universal Motors',
    homeTitle: 'Japanese Used Cars for Sale, Shipped Worldwide | Universal Motors',
    homeDescription: 'Buy quality Japanese used cars, trucks and machinery direct from Japan, UAE and Thailand stock. Inspected, shipped by RoRo or container to Africa, the Caribbean, South America and Europe.',
    listingTitle: '{h1} | Universal Motors',
    listingDescription: 'Browse {count} {subject} from our {origin} stock. Inspected before shipping, clear FOB prices in USD and worldwide delivery from Universal Motors.',
    productTitle: '{name} {year} – Stock {stockId} | Universal Motors',
    productDescription: '{name} {year}, {mileage}, {engine}, {transmission}, {fuel}. Located in {origin}. Stock ID {stockId}. Request a shipping quotation from Universal Motors.',
    targetTitle: 'Used Cars for Sale {inCountry} | Universal Motors',
    targetDescription: 'Import inspected Japanese used cars {inCountry}. Shipping via {ports}, import rules, costs, eligible stock and quotations from Universal Motors.',
    notFoundTitle: 'Page not found | Universal Motors'
  },
  common: {
    inCountry: 'in {country}',
    toCountry: 'to {country}',
    stockOf: '{country} stock',
    viewAll: 'View all',
    viewDetails: 'View details',
    vehicles: 'vehicles',
    vehicle: 'vehicle',
    results: '{count} vehicles',
    noResults: 'No vehicles match this selection right now.',
    noResultsHint: 'Try removing a filter, or ask us to source one from Japanese auctions — we cover about {auction} cars a week.',
    priceOnRequest: 'Price on request',
    fob: 'FOB',
    indicative: 'Indicative conversion. Quotations are issued in USD.',
    reserved: 'Reserved',
    sold: 'Sold',
    new: 'New',
    sampleRecord: 'Sample record',
    close: 'Close',
    menu: 'Menu',
    skip: 'Skip to content',
    learnMore: 'Learn more',
    breadcrumb: 'Breadcrumb'
  },
  nav: {
    japaneseCars: 'Japanese used cars',
    trucks: 'Trucks',
    machinery: 'Machinery',
    stockCountries: 'Stock locations',
    destinations: 'Destinations',
    howToBuy: 'How to buy',
    howToPay: 'How to pay',
    faqs: 'FAQs',
    about: 'About us',
    contact: 'Contact',
    offices: 'Global offices',
    companyProfile: 'Company profile',
    privacy: 'Privacy policy',
    terms: 'Terms of service'
  },
  selectors: {
    stockCountry: 'Stock country',
    stockHelp: 'Shows the stock you can import. Set from your location on the first visit; change it any time.',
    currency: 'Currency',
    currencyHelp: 'Prices are shown in USD by default.',
    language: 'Language',
    notPublished: 'Not yet available in this language'
  },
  search: {
    placeholder: 'Search make, model, stock ID or destination…',
    label: 'Search the site',
    hint: 'Type at least 2 characters',
    none: 'No matching pages. Try a make, a model or a country name.',
    kindPage: 'Page',
    kindArchive: 'Listing archive',
    kindFilter: 'Filter page',
    kindListing: 'Listing'
  },
  types: { cars: 'Cars', trucks: 'Trucks', machinery: 'Machinery' },
  typesLower: { cars: 'cars', trucks: 'trucks', machinery: 'machinery' },
  conditions: { used: 'Used', new: 'New' },
  bodies: {
    sedan: 'Sedan', hatchback: 'Hatchback', suv: 'SUV', 'station-wagon': 'Station wagon', 'mini-van': 'Mini van',
    van: 'Van', 'pick-up': 'Pick-up', coupe: 'Coupe', truck: 'Truck', excavator: 'Excavator'
  },
  bodiesPlural: {
    sedan: 'sedans', hatchback: 'hatchbacks', suv: 'SUVs', 'station-wagon': 'station wagons', 'mini-van': 'mini vans',
    van: 'vans', 'pick-up': 'pick-ups', coupe: 'coupes', truck: 'trucks', excavator: 'excavators'
  },
  filters: {
    title: 'Refine',
    brand: 'Make',
    body: 'Body type',
    steering: 'Steering',
    transmission: 'Transmission',
    drivetrain: 'Drivetrain',
    fuel: 'Fuel',
    colour: 'Colour',
    model: 'Model',
    year: 'Year',
    engine: 'Engine size',
    mileage: 'Mileage',
    any: 'Any',
    clear: 'Clear',
    remove: 'Remove {filter}',
    values: {
      'right-hand': 'Right-hand drive', 'left-hand': 'Left-hand drive',
      automatic: 'Automatic', manual: 'Manual',
      '2wd': '2WD', '4wd': '4WD',
      petrol: 'Petrol', diesel: 'Diesel', 'hybrid-petrol': 'Hybrid (petrol)', 'hybrid-diesel': 'Hybrid (diesel)', electric: 'Electric', 'plug-in-hybrid': 'Plug-in hybrid',
      white: 'White', black: 'Black', silver: 'Silver', gray: 'Grey', blue: 'Blue', red: 'Red', green: 'Green', yellow: 'Yellow', pearl: 'Pearl white', brown: 'Brown', beige: 'Beige'
    },
    yearRange: '{from}–{to}',
    engineRange: '{from}–{to} cc',
    mileageRange: '{from}–{to} km'
  },
  listing: {
    h1: 'Used {subject} from {origin}',
    h1Target: 'Used {subject} from {origin} for {target}',
    h1New: 'New {subject} from {origin}',
    h1NewTarget: 'New {subject} from {origin} for {target}',
    subjectAll: 'vehicles',
    intro: 'Every vehicle below is in our {origin} yard or bought at auction for export. Prices are FOB in USD; ask for a CIF quotation to your port.',
    introTarget: 'Only stock that meets {target} import rules is shown. Prices are FOB in USD; ask for a CIF quotation to {ports}.',
    sort: 'Newest first',
    browseBy: 'Browse by',
    noindexNote: 'This combination is not indexed by search engines.',
    allowedNote: 'Showing {count} of {total} vehicles eligible for {target}.'
  },
  product: {
    specs: 'Specifications',
    stockId: 'Stock ID',
    year: 'Year',
    mileage: 'Mileage',
    hours: 'Hours',
    engine: 'Engine',
    transmission: 'Transmission',
    fuel: 'Fuel',
    drivetrain: 'Drive',
    steering: 'Steering',
    colour: 'Colour',
    doorsSeats: 'Doors / seats',
    location: 'Location',
    body: 'Body type',
    price: 'FOB price',
    copy: 'Copy stock ID',
    copied: 'Copied',
    enquire: 'Get a CIF quotation',
    whatsapp: 'Ask on WhatsApp',
    call: 'Call us',
    soldNote: 'This vehicle has been sold. Here is similar stock you can buy now.',
    reservedNote: 'This vehicle is reserved. You can still enquire to join the waiting list or see similar stock.',
    similar: 'Similar stock',
    inspection: 'Inspected before shipping: we confirm the actual condition matches this specification sheet.',
    eligibility: 'Check eligibility',
    eligibleFor: 'Eligible destinations',
    whatsappText: 'Hello Universal Motors, I am interested in stock {stockId} ({name} {year}).',
    sampleNote: 'Sample record for this build. Specifications will be filled in from the live stock feed.'
  },
  home: {
    eyebrow: 'Global vehicle marketplace',
    h1: 'Quality Japanese used cars, inspected and shipped to your port',
    lead: 'Buy direct from our stock in Japan, the UAE and Thailand, plus about {auction} auction cars a week. Clear FOB prices in USD and a team that handles shipping, documents and delivery.',
    ctaBrowse: 'Browse Japanese stock',
    ctaQuote: 'Get a quotation',
    stat1: 'vehicles in stock',
    stat2: 'RoRo sailings a month',
    stat3: 'container shipments a month',
    stat4: 'destination markets',
    featured: 'Latest stock from {origin}',
    featuredHelp: 'Change the stock country in the header to see other locations.',
    byMake: 'Japanese makes',
    byBody: 'Body types',
    byLocation: 'Stock locations',
    byDestination: 'Choose your destination',
    destinationLead: 'Each destination page explains import rules, shipping routes, costs and the stock you can import.',
    whyTitle: 'Why buyers choose Universal Motors',
    why1t: 'Inspected before shipping',
    why1: 'Every car is checked so the actual specification and condition match the sheet you approved.',
    why2t: 'Japan, UAE and Thailand stock',
    why2: 'Right-hand and left-hand drive stock, so you only see vehicles your country accepts.',
    why3t: 'Regular sailings',
    why3: 'Two to three RoRo ships and four to five container shipments every month.',
    why4t: 'No membership fees',
    why4: 'Registration is free with no hidden charges. Pay only for the car, freight and the services you choose.',
    trucksTitle: 'Trucks and machinery'
  },
  country: {
    h1: 'Import quality used cars {toCountry}',
    lead: 'Universal Motors ships inspected Japanese used cars {toCountry} through {ports}. {eligible} vehicles in our stock currently meet {country} import rules.',
    ctaBrowse: 'Browse eligible stock',
    ctaQuote: 'Request a quotation',
    ctaContact: 'Talk to our team',
    factsTitle: 'At a glance',
    factPort: 'Main ports',
    factTransit: 'Sea transit from Japan',
    factTransitValue: 'about {min}–{max} days',
    factDrive: 'Driving side',
    factCurrency: 'Local currency',
    driveLeft: 'Left side (right-hand drive vehicles)',
    driveRight: 'Right side (left-hand drive vehicles)',
    inventoryTitle: 'Popular Japanese cars {inCountry}',
    inventoryLead: 'Stock below meets {country} import rules today. Models buyers in {country} often ask about:',
    inventoryEmpty: 'None of our current stock meets {country} import rules. Tell us what you need and we will source it from auction.',
    shippingTitle: 'Shipping cars from Japan {toCountry}',
    shippingLead: 'We book RoRo and container space every month and send you the bill of lading as soon as the vessel sails.',
    shippingPorts: 'Discharge ports: {ports}.',
    shippingTransit: 'Typical sea transit from Japan is about {min}–{max} days, depending on vessel and route.',
    shippingLandlocked: '{country} is landlocked, so vehicles land at {via} and continue by road. We can arrange the inland leg through a clearing agent.',
    shippingMethods: 'RoRo is usually cheapest for a single car; containers suit several cars or high-value vehicles.',
    rulesTitle: '{country} vehicle import requirements',
    rulesLead: 'What we check before we offer a vehicle for {country}:',
    rulesDocs: 'Every shipment includes the commercial invoice, bill of lading and export certificate (deregistration certificate).',
    rulesDuties: 'Import duty, VAT and registration fees are set by {country} authorities and are paid at clearance. We never advertise a fixed landed price without a full calculation.',
    rulesPending: 'Our team confirms the current {country} rules in writing with every quotation.',
    rule_age: 'Passenger cars must be no older than {years} years from the {basis}. We only offer cars inside this limit.',
    rule_basis_manufacture: 'year of manufacture',
    rule_basis_registration: 'year of first registration',
    rule_ageExcise: 'Older vehicles attract an additional excise duty, so newer cars are often cheaper to land. Ask us for an age-based estimate.',
    rule_agePenalty: 'Vehicles older than {years} years attract an over-age penalty at clearance.',
    rule_lhdOnly: 'Only left-hand drive vehicles can be registered, so we show left-hand drive stock only.',
    rule_rhdPreferred: 'Traffic drives on the left, so right-hand drive Japanese vehicles are the natural choice.',
    rule_lhdPreferred: 'Traffic drives on the right, so we recommend left-hand drive stock from our UAE yard.',
    rule_preInspection: 'A pre-shipment roadworthiness inspection by {body} is completed before the car is loaded.',
    rule_freeZoneOnly: 'Used vehicle imports are generally limited to the free zones ({zones}). Tell us your consignee and we will confirm before you pay.',
    rule_canada15: 'Vehicles 15 years and older can be imported without meeting current Canadian safety standards, so we show stock aged 15 years or more.',
    rule_euApproval: 'Japanese-market vehicles need an individual approval and roadworthiness test ({authority}) before registration.',
    rule_ukIva: 'Vehicles under 10 years old usually need IVA approval before DVLA registration; older vehicles need an MOT and DVLA registration.',
    rule_irelandVrt: 'Vehicle Registration Tax (VRT) is paid on arrival and the car is registered through an NCTS centre.',
    rule_landlocked: 'Cars are shipped to {via} and driven or trucked inland.',
    howTitle: 'How to buy a car from Japan for {country}',
    how1t: 'Choose a car',
    how1: 'Pick from eligible stock or send us the model you want from auction.',
    how2t: 'Get a CIF quotation',
    how2: 'We price the car, freight to {port} and insurance, and confirm import eligibility.',
    how3t: 'Pay securely',
    how3: 'Pay by bank transfer to our company account. We reserve the car when payment is confirmed.',
    how4t: 'We ship',
    how4: 'We handle export inspection, deregistration and booking, then send you the documents.',
    how5t: 'Clear and collect',
    how5: 'Your clearing agent clears the car at {port} and you register it locally.',
    trustTitle: 'Why {country} buyers can trust us',
    trust1: 'Offices in Dubai, Tokyo and Nonthaburi with direct phone lines.',
    trust2: '{roro} RoRo sailings and {container} container shipments every month.',
    trust3: 'Every car inspected against its specification sheet before shipping.',
    trust4: 'Free registration, no hidden membership fees.',
    formTitle: 'Request a quotation for {country}',
    faqTitle: 'Importing a car {toCountry}: questions and answers',
    faqTransitQ: 'How long does shipping from Japan {toCountry} take?',
    faqTransitA: 'Sea transit is usually about {min}–{max} days to {ports}, plus a few days for export preparation and booking. We send the vessel name and bill of lading as soon as it sails.',
    faqPortQ: 'Which port will my car arrive at?',
    faqPortA: 'We ship to {ports}. Tell us your nearest port and we will quote freight to it.',
    faqCurrencyQ: 'Can I see prices in {currency}?',
    faqCurrencyA: 'Yes. Use the currency selector to see an indicative conversion. Quotations and invoices are issued in USD.',
    faqAgeQ: 'Is there an age limit for imported cars?',
    faqAgeA_rule: 'Yes. {rule}',
    faqAgeA_none: 'We confirm the current age and steering rules for {country} with every quotation, and only offer vehicles that qualify.',
    faqDocsQ: 'Which documents will I receive?',
    faqDocsA: 'The commercial invoice, bill of lading, export certificate and, where required, the pre-shipment inspection certificate.',
    faqCostQ: 'What else will I pay apart from the car price?',
    faqCostA: 'With an FOB price you also pay freight, insurance, import duty, VAT, clearance and registration. With a CIF price, freight and insurance are already included.',
    keywordsTitle: 'Related searches'
  },
  form: {
    title: 'Request a quotation',
    name: 'Full name',
    email: 'Email',
    phone: 'Phone / WhatsApp',
    country: 'Destination country',
    port: 'Destination port',
    vehicle: 'Vehicle or stock ID',
    message: 'Message',
    submit: 'Send request',
    sending: 'Sending…',
    success: 'Thank you. Our sales team will reply within one business day.',
    error: 'Sorry, something went wrong. Please try again or contact us on WhatsApp.',
    privacy: 'We use your details only to answer this request.',
    selectCountry: 'Select a country'
  },
  pages: {
    'about-universal-motors': {
      title: 'About Universal Motors',
      description: 'Universal Motors exports quality Japanese used cars, trucks and machinery from Japan, the UAE and Thailand to buyers worldwide.',
      body: [
        'Universal Motors is an exporter of used Japanese cars, trucks and heavy machinery. We source vehicles from our own yards and from Japanese auctions, so buyers get a wide selection and fair prices.',
        'We focus on both right-hand and left-hand drive vehicles, with stock in Japan, the United Arab Emirates and Thailand, and access to about 150,000 auction vehicles every week.',
        'Our team inspects every vehicle before shipping to confirm that its actual specification and condition match the specification sheet, then handles export documents and shipping to your port.',
        'We are not just selling vehicles: we aim to deliver trust, reliability and value in every transaction.'
      ]
    },
    destinations: {
      title: 'Vehicle Export Destinations',
      description: 'Explore the 43 destination markets served by Universal Motors. Choose your country to view local vehicle import information and available stock.',
      body: []
    },
    'quick-import-guide': {
      title: 'Quick Import Guide',
      description: 'A practical overview of choosing an eligible vehicle, requesting an export quotation, preparing documents and arranging shipping with Universal Motors.',
      body: [
        'Choose your destination. Start with the country page to review the market information and the relevant contact route.',
        'Confirm import eligibility. Vehicle age, steering position, vehicle category, inspection, emissions and registration requirements vary by country and can change. Confirm the current rules with the relevant local authority or a licensed clearing agent before committing to a vehicle.',
        'Choose a vehicle. Browse available stock or ask Universal Motors to source a vehicle from its export network. Confirm the stock ID, specification, condition, inspection information and current availability.',
        'Request an export quotation. Ask the sales team to confirm the vehicle price and the shipping basis, such as FOB or CIF, together with any freight or insurance included. Duties, taxes, port handling and local clearance charges may be additional.',
        'Confirm the order and documents. Review the proforma invoice and payment instructions, then confirm the export documents required for your destination with your sales contact and clearing agent.',
        'Arrange shipping and destination clearance. Shipping may be arranged by RoRo or container depending on the vehicle and route. Vessel schedules and transit estimates can change; coordinate arrival, customs clearance and collection with your local agent.'
      ]
    },
    'company-profile': {
      title: 'Company profile',
      description: 'Company profile of Universal Motors LTD: offices, contact lines and export services.',
      body: [
        'Company: Universal Motors LTD.',
        'Headquarters: Premises 8253, Dubai Digital Park, Building A2, Dubai Silicon Oasis, Dubai, UAE.',
        'Offices: Tokyo (Japan) and Nonthaburi (Thailand).',
        'Services: export of used cars, trucks and machinery; auction sourcing; pre-shipment inspection; RoRo and container shipping.'
      ]
    },
    'how-to-buy': {
      title: 'How to buy a used car from Universal Motors',
      description: 'Five simple steps to buy and import a Japanese used car with Universal Motors.',
      body: [
        'Register for free. There is no membership fee and no hidden charge.',
        'Choose a vehicle from our stock, or ask us to buy one at auction for you.',
        'Request a quotation. We confirm the FOB or CIF price and whether the car meets your country’s import rules.',
        'Pay by bank transfer. When payment is confirmed we reserve the car, complete inspection and book shipping.',
        'Receive your documents and collect the car at your port with your clearing agent.'
      ]
    },
    testimonials: {
      title: 'Customer testimonials',
      description: 'Video and written testimonials from Universal Motors customers around the world.',
      body: []
    },
    'how-to-pay': {
      title: 'How to pay',
      description: 'Payment methods and steps for buying a vehicle from Universal Motors.',
      body: [
        'We accept telegraphic transfer (T/T) to our company bank account. Bank details are shown on your proforma invoice; never pay into an account that is not on our official invoice.',
        'Send the payment receipt to your sales contact so we can match it quickly.',
        'Prices are quoted in USD. If you see another currency on this site, it is an indicative conversion only.',
        'If you cancel an order after payment, the car may need to be resold and any resulting costs are deducted, as described in our terms.'
      ]
    },
    faqs: {
      title: 'Frequently asked questions',
      description: 'Answers about our inventory, auctions, payment, inspection and delivery.',
      body: []
    },
    'contact-us': {
      title: 'Contact Universal Motors',
      description: 'Phone, WhatsApp and email contacts for Universal Motors sales and support.',
      body: ['Our sales team answers Monday to Friday 9:00–18:00 and Saturday 9:00–13:00.']
    },
    'global-offices': {
      title: 'Global offices',
      description: 'Universal Motors offices in Dubai, Tokyo and Nonthaburi.',
      body: ['We only list offices we operate ourselves.']
    },
    'privacy-policy': {
      title: 'Privacy policy',
      description: 'How Universal Motors handles personal data.',
      body: [
        'We collect the details you send us (name, email, phone, destination and vehicle interest) to answer enquiries and prepare quotations.',
        'We use analytics to understand which pages and countries bring enquiries. We do not sell personal data.',
        'To ask for a copy or deletion of your data, email info@universalmotorsltd.com.'
      ]
    },
    'terms-of-service': {
      title: 'Terms of service',
      description: 'Terms for buying vehicles from Universal Motors.',
      body: [
        'Prices are FOB in USD unless a quotation states CIF. Freight, insurance, duties and local fees depend on the destination.',
        'A vehicle is reserved only when payment is confirmed. If an order is cancelled, the vehicle may be resold and any balance and costs incurred are charged.',
        'Buyers are responsible for checking that a vehicle can be imported and registered in their country; we help by confirming known rules with every quotation.'
      ]
    },
    info: {
      title: 'Information centre',
      description: 'Company information, vehicle sourcing, export, inspection, shipping and customer support information from Universal Motors.',
      body: [
        'Universal Motors LTD exports cars, trucks and machinery to customers in international markets. Inventory shown on this website may be held by Universal Motors or supplied by participating dealers; the stock origin and listing details identify the relevant vehicle.',
        'Buyers can browse available inventory, request additional photographs and vehicle details, ask for an export quotation, and confirm shipping options with the sales team before placing an order.',
        'Vehicle specifications and availability can change. Please ask us to reconfirm the stock ID, condition, price, documents and shipping estimate before making payment.',
        'Import eligibility, inspection requirements, duties, taxes, registration and port charges vary by destination. Buyers should confirm the current requirements with the relevant local authorities or a licensed clearing agent before purchase.'
      ]
    },
    nap: {
      title: 'Business details and contact information',
      description: 'Official business name, office addresses, telephone numbers and email contacts for Universal Motors LTD.',
      body: [
        'The business name used for customer enquiries is Universal Motors LTD. The following office addresses and contact channels are published to help customers verify and contact the business.',
        'For quotations, vehicle availability and sales enquiries, contact csd@universalmotorsltd.com. For general information and website-related requests, contact info@universalmotorsltd.com.',
        'Please use the bank account details shown on an official Universal Motors proforma invoice only. If payment instructions appear to change, verify them with your established sales contact using a previously confirmed telephone number.'
      ]
    },
    sitemap: {
      title: 'HTML sitemap',
      description: 'Browse the main sections, stock origins, destination pages, company information and policies on the Universal Motors website.',
      body: ['Use this page to navigate the main sections of the Universal Motors website. The XML sitemap for search engines is also available separately.']
    },
    'cookie-policy': {
      title: 'Cookie policy',
      description: 'Information about cookies, local storage and similar technologies used by the Universal Motors website.',
      body: [
        'This website may use essential browser storage to remember your selected stock origin, destination country and display currency, so that navigation and price presentation remain consistent between pages.',
        'The website may also use analytics technologies to measure page visits and understand how visitors use inventory, enquiry and information pages. Analytics configuration and availability can depend on your browser settings and applicable consent requirements.',
        'You can control or clear cookies and local storage through your browser settings. Blocking essential storage may cause selected preferences or some site features to reset.',
        'For questions about personal data or analytics-related requests, contact info@universalmotorsltd.com. Please also read our Privacy Policy.'
      ]
    },
    'shipping-policy': {
      title: 'Shipping and delivery information',
      description: 'How export shipping, freight quotations, documentation and delivery estimates are handled by Universal Motors.',
      body: [
        'Shipping arrangements are confirmed individually for each vehicle and destination. Depending on the vehicle and route, shipping may be arranged by RoRo or container service.',
        'A shipping estimate is not a guaranteed departure or arrival date. Vessel schedules, port operations, customs processing, weather and carrier changes can affect transit times.',
        'The quotation or proforma invoice will state whether the price is FOB, C&F or CIF and identify any included freight or insurance. Destination duties, taxes, port handling, customs clearance, registration and other local charges are payable as stated in the quotation or by the relevant local service providers.',
        'Export documents are prepared according to the transaction and destination requirements. Buyers should confirm the documents required by their local customs and registration authorities before purchase.'
      ]
    },
    'cancellation-refund-policy': {
      title: 'Cancellation and refund policy',
      description: 'Important information about order cancellation, vehicle resale, incurred costs and payment reconciliation.',
      body: [
        'A vehicle is treated as reserved after payment has been confirmed and the order has been accepted by Universal Motors. Please contact your sales representative promptly if you need to request a change or cancellation.',
        'Cancellation requests are reviewed against the signed quotation, proforma invoice, purchase stage and costs already incurred. Where a vehicle must be resold, the resale result and reasonable transaction, auction, inspection, bank, documentation or logistics costs may affect the final amount due.',
        'Any refundable balance, deduction or additional amount will be calculated against the applicable transaction documents and communicated to the buyer. This page does not promise an unconditional or fixed-percentage refund.',
        'For a payment trace or cancellation request, email csd@universalmotorsltd.com and include your proforma invoice or stock reference. The signed transaction documents prevail if they contain terms specific to your order.'
      ]
    },
    disclaimer: {
      title: 'Website disclaimer',
      description: 'Important information about inventory accuracy, vehicle specifications, pricing, import rules and third-party services.',
      body: [
        'Vehicle listings, photographs, specifications, prices and availability are provided for information and may change without notice. Confirm the current details and stock status with Universal Motors before making payment.',
        'Photographs and descriptions should be read together with the vehicle inspection documents and the final quotation. Minor differences in presentation, translation, measurement or equipment may occur; the confirmed transaction documents identify the vehicle being purchased.',
        'Import laws, age limits, steering requirements, emissions standards, duties and registration rules are determined by each destination authority and may change. Buyers are responsible for confirming that a vehicle is eligible for import and registration.',
        'Shipping dates, freight rates, exchange rates and third-party services are estimates or external arrangements unless expressly confirmed in writing. Nothing on this website replaces the signed quotation, proforma invoice or applicable law.'
      ]
    }
  },
  faqs: [
    { q: 'Can I buy left-hand drive cars from Universal Motors?', a: 'Yes. Left-hand drive cars usually come from our UAE stock, and from US, European and South Korean inventory.' },
    { q: 'How many cars are available?', a: 'We usually hold more than a thousand cars in regular inventory, plus access to about 150,000 cars a week at the online auctions we cover.' },
    { q: 'How often do you ship?', a: 'Usually two to three RoRo ships and four to five container shipments a month.' },
    { q: 'Do you inspect the cars before shipping?', a: 'Yes. Every car is inspected to confirm there is no difference between the actual specification and the specification sheet.' },
    { q: 'What do I need to do to buy a car?', a: 'Register for free, choose a car and request a quotation. Once registered you can buy any car you want.' },
    { q: 'Is there a membership fee?', a: 'No. There are no membership fees or hidden charges.' },
    { q: 'Can I cancel my order?', a: 'If you cancel, we may have to resell the car at auction or another way, and you pay the balance plus any costs incurred.' },
    { q: 'How long until I receive my car?', a: 'It depends on the shipping schedule and your destination. Each destination page shows typical transit times.' },
    { q: 'If a car costs $2,000, what else will I pay?', a: 'With an FOB price you pay freight, clearance, import duty, registration, compliance and any other local fees. With a C&F price, freight is already included.' },
    { q: 'Who can register?', a: 'Any car dealer or individual buyer. Individual buyers should check their country’s import regulations before buying.' }
  ],
  footer: {
    tagline: 'Japanese used cars, trucks and machinery for buyers worldwide.',
    stock: 'Stock',
    help: 'Help',
    company: 'Company',
    destinations: 'Popular destinations',
    hours: 'Mon–Fri 9:00–18:00 · Sat 9:00–13:00',
    rights: '© {year} Universal Motors LTD. All rights reserved.',
    preview: 'Preview build: inventory marked as sample data will be replaced by the live stock feed.'
  },
  notFound: {
    title: 'We could not find that page',
    body: 'The address may be mistyped, or the vehicle may no longer be listed. These pages may help:'
  }
};

export default en;

type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : T extends object ? { [K in keyof T]: Widen<T[K]> } : T;
type EnglishOnlyPage = 'info' | 'nap' | 'sitemap' | 'cookie-policy' | 'shipping-policy' | 'cancellation-refund-policy' | 'disclaimer' | 'destinations' | 'quick-import-guide';
type WidenedMessages = Widen<typeof en>;
export type Messages = Omit<WidenedMessages, 'pages'> & {
  pages: Omit<WidenedMessages['pages'], EnglishOnlyPage> &
    Partial<Pick<WidenedMessages['pages'], EnglishOnlyPage>>;
};
