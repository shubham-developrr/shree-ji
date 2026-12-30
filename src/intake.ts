import type { Field, Pair, ServiceForm } from "./site";
const pair = (s: string) => s.split("|") as Pair;
const field = (
  label: string,
  type: Field["type"] = "text",
  required = true,
): Field => ({ label: pair(label), type, required, options: [] });
const optional = (label: string) => field(label, "text", false);
const select = (label: string, ...choices: string[]): Field => ({
  ...field(label, "select"),
  options: choices.map(pair),
});
const detail = (s: string) => field(s, "textarea");
const name = field(
  "आवेदक का पूरा नाम (प्रमाण के अनुसार)|Applicant’s full name as on proof",
);
const phone = field("संपर्क मोबाइल नंबर|Contact mobile number", "phone");
const dob = field("जन्मतिथि|Date of birth", "past");
const gender = select("लिंग|Gender", "पुरुष|Male", "महिला|Female", "अन्य|Other");
const parent = field(
  "माता, पिता या अभिभावक का पूरा नाम|Parent or guardian’s full name",
);
const address = detail(
  "वर्तमान पता • मकान, गाँव / वार्ड, डाकघर, ज़िला, राज्य|Current address • house, village / ward, post office, district, state",
);
const pin = field("पिन कोड|Postal PIN code", "pin");
const permanent = detail(
  "स्थायी पता (समान हो तो ‘वही’ लिखें)|Permanent address (enter ‘same’ if unchanged)",
);
const purpose = field(
  "प्रमाण पत्र का उद्देश्य और संस्था|Purpose and receiving institution",
);
const work = field("व्यवसाय / पेशा|Occupation");
const income = field(
  "परिवार की कुल वार्षिक आय (₹)|Annual family income (₹)",
  "number",
);
const email = field("ईमेल पता|Email address", "email", false);
const task = (...values: string[]) =>
  select("किस काम में सहायता चाहिए?|What help do you need?", ...values);
const notes = optional(
  "अन्य जानकारी (पहचान संख्या न लिखें)|Other details (no ID numbers)",
);
const location = field(
  "गाँव / वार्ड, ब्लॉक और ज़िला|Village / ward, block and district",
);
const person = [
  name,
  phone,
  dob,
  gender,
  parent,
  address,
  pin,
  optional("अंग्रेज़ी में पूरा नाम|Full name in English"),
  field("थाना और ब्लॉक / नगर निकाय|Police station and block or local body"),
  optional("माता / पिता / जीवनसाथी का अन्य नाम|Other parent or spouse’s name"),
];
const eventType = task(
  "नया पंजीकरण|New registration",
  "देर से पंजीकरण|Delayed registration",
  "प्रति चाहिए|Copy of certificate",
  "सुधार|Correction",
  "स्थिति जानें|Check registration",
);
const place = detail(
  "स्थान • अस्पताल या घर, गाँव / वार्ड, ज़िला और राज्य|Place • hospital or home, village / ward, district and state",
);
const relation = field("सूचना देने वाले का संबंध|Informant’s relationship");
const bank = field(
  "बैंक / संस्था का नाम (खाता संख्या नहीं)|Bank or institution (no account number)",
);
const provider = field("सेवा प्रदाता / कंपनी का नाम|Service provider");
const bill = task(
  "बिल देखें|Check dues",
  "भुगतान में सहायता|Payment assistance",
  "रसीद चाहिए|Receipt",
  "गलत बिल / शिकायत|Bill dispute",
);
const period = field("बिल का महीना या अवधि|Billing month or period");
const due = field("भुगतान की अंतिम तारीख|Due date", "date", false);
const serviceArea = field("कनेक्शन का क्षेत्र और शहर|Connection locality and city");
const recharge = task(
  "नया पैक|New plan",
  "रिचार्ज|Recharge",
  "बकाया / हाल का भुगतान जाँचें|Check dues or recent payment",
);
const plan = field("पैक, राशि या अवधि|Plan, amount or validity");
const travel = [
  task(
    "नई यात्रा|New journey",
    "बदलाव|Change",
    "रद्द / रिफंड|Cancellation or refund",
    "स्थिति|Status",
  ),
  field("प्रस्थान स्थान|From"),
  field("गंतव्य|To"),
  field("यात्रा की तारीख|Journey date", "date"),
  detail(
    "यात्री • पहचान पत्र जैसा नाम, उम्र और लिंग, हर यात्री अलग पंक्ति में|Passengers • name as on ID, age and gender, one per line",
  ),
  optional("पसंदीदा समय|Preferred time"),
];
const newHelp = "नया आवेदन|New application",
  update = "सुधार|Correction",
  status = "स्थिति|Status",
  renew = "नवीनीकरण|Renewal",
  kyc = "ई-केवाईसी|e-KYC";
const fields: Record<string, Field[]> = {
  income: [
    ...person,
    permanent,
    work,
    field("आय का वित्तीय वर्ष|Financial year for income"),
    detail(
      "हर स्रोत की वार्षिक आय • वेतन, खेती, व्यापार, पेंशन व अन्य|Annual income by source • salary, farming, business, pension and other",
    ),
    income,
    purpose,
  ],
  caste: [
    ...person,
    permanent,
    select(
      "श्रेणी|Category",
      "अनुसूचित जाति|SC",
      "अनुसूचित जनजाति|ST",
      "अन्य पिछड़ा वर्ग|OBC",
      "पुष्टि चाहिए|Need help",
    ),
    field("जाति और उपजाति, यदि लागू हो|Caste and sub-caste if applicable"),
    optional(
      "परिवार में जाति प्रमाण पत्र किसका है? संख्या न लिखें|Relative holding caste proof, if any (no number)",
    ),
    select(
      "आवश्यक प्रारूप|Required format",
      "उत्तर प्रदेश|Uttar Pradesh",
      "केंद्रीय|Central",
      "पुष्टि चाहिए|Need help",
    ),
    purpose,
  ],
  domicile: [
    ...person,
    permanent,
    field("उत्तर प्रदेश में कब से रह रहे हैं?|Resident in Uttar Pradesh since"),
    field("वर्तमान पते पर निवास की अवधि|Duration at present address"),
    field("जन्म का स्थान और ज़िला|Place and district of birth"),
    work,
    purpose,
  ],
  pan: [
    name,
    phone,
    dob,
    gender,
    field("कार्ड पर छपने वाला नाम|Name to print on card"),
    field("माता या पिता का पूरा नाम|Parent’s full name"),
    optional("दूसरे अभिभावक का नाम|Other parent’s full name"),
    field("नागरिकता|Citizenship"),
    address,
    pin,
    email,
    select(
      "आवेदक|Applicant",
      "भारतीय वयस्क|Indian adult",
      "नाबालिग|Minor",
      "अन्य • परामर्श|Other • consultation",
    ),
    field("आय का स्रोत (लागू न हो तो ‘नहीं’)|Source of income or none"),
    select(
      "कार्ड का विकल्प|Card preference",
      "ई-पैन|e-PAN",
      "भौतिक कार्ड भी|Physical card too",
      "सलाह चाहिए|Need advice",
    ),
  ],
  birth: [
    eventType,
    optional("बच्चे का नाम (यदि रखा है)|Child’s name if named"),
    field("जन्म की तारीख|Date of birth", "past"),
    gender,
    place,
    field("माता का नाम|Mother’s name"),
    optional("पिता का नाम|Father’s name"),
    detail("जन्म के समय माता-पिता का पता|Parents’ address at birth"),
    detail("माता-पिता का स्थायी पता|Parents’ permanent address"),
    relation,
    address,
    pin,
    optional("यदि सुधार है तो सही विवरण|Correct details if amending"),
  ],
  death: [
    eventType,
    field("मृतक का पूरा नाम|Full name of deceased"),
    field("मृत्यु की तारीख|Date of death", "past"),
    place,
    field("मृत्यु के समय आयु|Age at death"),
    select(
      "मृतक का लिंग|Sex of deceased",
      "पुरुष|Male",
      "महिला|Female",
      "अन्य|Other",
    ),
    field("मृतक के माता-पिता या जीवनसाथी का नाम|Parent or spouse of deceased"),
    detail("मृतक का अंतिम पता|Last residence of deceased"),
    address,
    pin,
    relation,
    optional("यदि सुधार है तो सही विवरण|Correct details if amending"),
  ],
  voter: [
    task(
      "पहला पंजीकरण • फॉर्म 6|First registration • Form 6",
      "स्थानांतरण • फॉर्म 8|Shift residence • Form 8",
      "सुधार • फॉर्म 8|Correction • Form 8",
      "प्रतिस्थापन • फॉर्म 8|Replacement • Form 8",
    ),
    dob,
    gender,
    field("रिश्तेदार का नाम और संबंध|Relative’s name and relationship"),
    address,
    pin,
    field("इस पते पर कब से हैं? महीना और वर्ष|Resident since • month and year"),
    field("जन्म स्थान, ज़िला और राज्य|Place, district and state of birth"),
    optional("विधानसभा क्षेत्र|Assembly constituency"),
    optional(
      "पुराना पता या सुधार का विवरण|Previous address or correction details",
    ),
    email,
  ],
  aadhaar: [
    task(
      "पहला नामांकन|Enrolment",
      "पता बदलना|Address update",
      "मोबाइल बदलना|Mobile update",
      "नाम या जन्मतिथि|Name or birth date",
      "बायोमेट्रिक|Biometrics",
      "अपडेट की स्थिति|Update status",
    ),
    select(
      "आयु वर्ग|Age group",
      "5 वर्ष से कम|Under 5",
      "5 से 17 वर्ष|5 to 17",
      "18 वर्ष या अधिक|18 or above",
    ),
    location,
    select(
      "पंजीकृत मोबाइल उपलब्ध है?|Registered phone available?",
      "हाँ|Yes",
      "नहीं|No",
      "लागू नहीं|Not applicable",
    ),
  ],
  passport: [
    task(
      "नया पासपोर्ट|Fresh passport",
      "दोबारा जारी|Reissue",
      "अपॉइंटमेंट सहायता|Appointment help",
      status,
    ),
    select(
      "प्रक्रिया|Processing",
      "सामान्य|Normal",
      "तत्काल|Tatkaal",
      "सलाह चाहिए|Need advice",
    ),
    dob,
    gender,
    field("जन्म स्थान, ज़िला और देश|Birthplace, district and country"),
    address,
    pin,
    field("माता और पिता के नाम|Parents’ names"),
    work,
    permanent,
    field("वैवाहिक स्थिति|Marital status"),
    optional("नज़दीकी पासपोर्ट सेवा केंद्र|Preferred Passport Seva location"),
    optional(
      "पिछला पता / दोबारा जारी करने का कारण|Previous address or reason for reissue",
    ),
    email,
  ],
  licence: [
    task(
      "लर्नर लाइसेंस|Learner’s licence",
      "स्थायी लाइसेंस|Driving licence",
      renew,
      update,
      "टेस्ट स्लॉट|Test slot",
    ),
    dob,
    address,
    pin,
    field("वाहन वर्ग • जैसे बाइक या कार|Vehicle classes • e.g. motorcycle or car"),
    field("संबंधित आरटीओ / ज़िला|RTO or district"),
    parent,
    gender,
    permanent,
    optional("शैक्षिक योग्यता|Educational qualification"),
    select(
      "मौजूदा लाइसेंस|Current licence",
      "नहीं है|None",
      "लर्नर|Learner",
      "स्थायी|Driving",
    ),
    field("लाइसेंस की समाप्ति तिथि|Licence expiry date", "date", false),
  ],
  itr: [
    task(
      "पहली बार रिटर्न|Original return",
      "संशोधित रिटर्न|Revised return",
      "ई-सत्यापन|e-Verification",
      status,
    ),
    field("आय का वित्तीय वर्ष|Financial year of income"),
    field(
      "आय के प्रकार • वेतन, व्यापार, ब्याज आदि|Income types • salary, business, interest etc.",
    ),
    select(
      "फॉर्म 16 / एआईएस उपलब्ध हैं?|Form 16 / AIS available?",
      "हाँ|Yes",
      "आंशिक|Partly",
      "नहीं|No",
    ),
    email,
  ],
  kisan: [
    task(newHelp, kyc, "किस्त की स्थिति|Payment status", update),
    location,
    field("भूमि का गाँव और तहसील|Village and tehsil of land"),
    optional("भूमि का क्षेत्रफल और इकाई|Land area and unit"),
    select(
      "भूमि रिकॉर्ड|Land record",
      "अपने नाम|In own name",
      "संयुक्त|Joint",
      "पुष्टि चाहिए|Need help",
    ),
    select(
      "पंजीकरण हुआ है?|Registered already?",
      "हाँ|Yes",
      "नहीं|No",
      "पता नहीं|Unsure",
    ),
    notes,
  ],
  pension: [
    select(
      "पेंशन योजना|Pension scheme",
      "वृद्धावस्था|Old age",
      "निराश्रित महिला|Destitute women",
      "दिव्यांगजन|Disability",
    ),
    task(newHelp, status, update, kyc),
    dob,
    gender,
    parent,
    address,
    pin,
    income,
    optional(
      "योजना के अनुसार कौन सा प्रमाण उपलब्ध है?|Which scheme-specific proof is available?",
    ),
  ],
  transfer: [
    task(
      "धन भेजने की प्रक्रिया|Transfer guidance",
      "लंबित भुगतान|Pending transfer",
      "वापसी / शिकायत|Reversal or complaint",
    ),
    bank,
    select(
      "माध्यम|Channel",
      "यूपीआई|UPI",
      "बैंक ट्रांसफर|Bank transfer",
      "काउंटर|Counter",
    ),
  ],
  account: [
    bank,
    select(
      "खाते का प्रकार|Account type",
      "बचत|Savings",
      "चालू|Current",
      "बुनियादी बचत|Basic savings",
      "नाबालिग|Minor",
    ),
    location,
    task(newHelp, kyc, status),
  ],
  insurance: [
    field("बीमा का प्रकार|Type of cover"),
    optional("बीमा कंपनी|Insurer"),
    task("नया बीमा|New policy", renew, "दावा|Claim", status),
    field("नवीनीकरण / घटना की तारीख|Renewal or incident date", "date", false),
  ],
  deposit: [
    bank,
    task(
      "नई जमा|Open deposit",
      renew,
      "परिपक्वता|Maturity",
      "समय पूर्व निकासी|Early withdrawal",
    ),
    field("जमा अवधि|Deposit term"),
    optional("अनुमानित राशि (₹)|Approximate amount (₹)"),
  ],
  loan: [
    field("ऋण का उद्देश्य|Loan purpose"),
    field("ज़रूरी राशि (₹)|Requested amount (₹)", "number"),
    work,
    optional("पसंदीदा बैंक|Preferred lender"),
    task(newHelp, status, "दस्तावेज़ जाँच|Document checklist"),
  ],
  banking: [
    bank,
    task(
      "मोबाइल बैंकिंग|Mobile banking",
      "इंटरनेट बैंकिंग|Internet banking",
      "यूपीआई|UPI",
      "भुगतान समस्या|Payment issue",
    ),
    select(
      "पंजीकृत मोबाइल उपलब्ध है?|Registered phone available?",
      "हाँ|Yes",
      "नहीं|No",
    ),
  ],
  electricity: [provider, serviceArea, bill, period, due],
  water: [
    field("जल विभाग / नगर निकाय|Water authority or local body"),
    serviceArea,
    field("वार्ड / मोहल्ला|Ward or neighbourhood"),
    bill,
    period,
    due,
  ],
  gas: [
    provider,
    field("वितरक / शहर|Distributor or city"),
    task(
      "सिलेंडर बुकिंग|Cylinder booking",
      "पाइप गैस बिल|Piped gas bill",
      "डिलीवरी स्थिति|Delivery status",
      "शिकायत|Complaint",
    ),
  ],
  mobile: [
    provider,
    recharge,
    select("कनेक्शन|Connection", "प्रीपेड|Prepaid", "पोस्टपेड|Postpaid"),
    field("रिचार्ज वाला मोबाइल नंबर|Mobile number to recharge", "phone"),
    plan,
  ],
  dth: [provider, recharge, plan, optional("चैनल / भाषा|Channels or language")],
  broadband: [provider, serviceArea, bill, period, due],
  train: [
    ...travel,
    field("चढ़ने का स्टेशन|Boarding station"),
    field("यात्रा श्रेणी और कोटा|Class and quota"),
    optional("ट्रेन और बर्थ की पसंद|Train and berth preference"),
  ],
  bus: [
    ...travel,
    field("बस अड्डा / पिकअप स्थान|Boarding stop"),
    field("उतरने का स्थान|Drop-off stop"),
    optional("बस और सीट की पसंद|Bus and seat preference"),
  ],
  flight: [
    ...travel,
    select("यात्रा प्रकार|Trip type", "एक तरफ़ा|One way", "आना-जाना|Return"),
    field("वापसी की तारीख|Return date", "date", false),
    field("केबिन श्रेणी|Cabin class"),
    email,
  ],
};

const localCertificates =
  "तैयारी ऑनलाइन हो सकती है। मूल कागज़ जाँचने के लिए केंद्र पर समय लें। तहसील अलग से सत्यापन कर सकती है।|Prepare online. Book a centre visit for original checks. The tehsil may require separate verification.";
const registrar =
  "जन्म या मृत्यु के स्थान का रजिस्ट्रार पंजीकरण करता है। देरी या सुधार के लिए वहाँ जाना पड़ सकता है।|The registrar at the place of occurrence handles registration. A delayed entry or correction may require a visit there.";
const bankVisit =
  "यहाँ केवल मार्गदर्शन। केवाईसी या लेनदेन के लिए बैंक की आधिकारिक सेवा या अधिकृत शाखा का उपयोग करें।|Guidance only. Use the bank’s official service or authorised branch for KYC or transactions.";
const providerVisit =
  "ऑनलाइन सहायता के लिए आना ज़रूरी नहीं। काउंटर पर भुगतान के लिए बिल या ग्राहक विवरण साथ लाएँ।|No visit needed for guidance. Bring the bill or customer details for counter assistance.";
const ticket =
  "यह टिकट नहीं है। किराया, उपलब्धता, यात्री विवरण और भुगतान की पुष्टि के बाद ही बुकिंग होगी।|This is a request, not a ticket. Booking needs separate confirmation of availability, fare, passenger details and payment.";
const visits: Record<string, string> = {
  income: localCertificates,
  caste: localCertificates,
  domicile: localCertificates,
  pan: "ई-सत्यापन हो सके तो ऑनलाइन प्रक्रिया संभव है। कागज़ी आवेदन के लिए फोटो, हस्ताक्षर और प्रमाण साथ लाएँ।|Electronic verification may allow online filing. For paper applications bring photos, signature and supporting proofs.",
  birth: registrar,
  death: registrar,
  voter:
    "ऑनलाइन आवेदन संभव है। बीएलओ पते की जाँच कर सकते हैं।|Online filing is available. A booth level officer may verify your address.",
  aadhaar:
    "नामांकन और बायोमेट्रिक बदलाव के लिए अधिकृत आधार केंद्र पर स्वयं जाएँ। यहाँ केवल मार्गदर्शन और बुकिंग सहायता है।|Attend a UIDAI-authorised centre for enrolment or biometrics. Shreeji offers guidance and booking help only.",
  passport:
    "आवेदन के बाद पासपोर्ट सेवा केंद्र पर अलग अपॉइंटमेंट लेकर मूल दस्तावेज़ सहित स्वयं जाएँ।|Attend the designated Passport Seva location in person with originals at your separate appointment.",
  licence:
    "ड्राइविंग टेस्ट के लिए निर्धारित टेस्ट स्थल जाएँ। दूसरे कामों के लिए सारथी के निर्देश देखें।|Attend the designated test location for a driving test. For other services follow Sarathi instructions.",
  itr: "ऑनलाइन रिटर्न और ई-सत्यापन संभव है। काउंटर सहायता के लिए आय के कागज़ लाएँ।|Online filing and e-verification are available. Bring income records for counter assistance.",
  kisan:
    "ओटीपी या फेस ई-केवाईसी उपलब्ध हो तो ऑनलाइन करें। बायोमेट्रिक के लिए अधिकृत केंद्र जाएँ।|Use OTP or face e-KYC online where available. Biometrics require an authorised centre.",
  pension:
    "योजना के अनुसार जाँच अलग हो सकती है। विधवा पेंशन के लिए मृत्यु प्रमाण और दिव्यांग पेंशन के लिए दिव्यांगता प्रमाण तैयार रखें।|Verification varies by scheme. Prepare the spouse’s death certificate or disability certificate where applicable.",
  transfer: bankVisit,
  account: bankVisit,
  banking: bankVisit,
  loan: bankVisit,
  deposit: bankVisit,
  insurance:
    "कंपनी के निर्देशानुसार ही दस्तावेज़ जमा करें। दावे या मूल दस्तावेज़ की जाँच के लिए शाखा जाना पड़ सकता है।|Submit records directly to the insurer. Claims or original checks may require a branch visit.",
  electricity: providerVisit,
  water: providerVisit,
  gas: providerVisit,
  mobile: providerVisit,
  dth: providerVisit,
  broadband: providerVisit,
  train: ticket,
  bus: ticket,
  flight: ticket,
};
export function visitAdvice(id: string): Pair | undefined {
  return Object.hasOwn(visits, id) ? pair(visits[id]) : undefined;
}
export function intake(id: string, variant = ""): ServiceForm | undefined {
  if (!Object.hasOwn(fields, id)) return;
  let questions = fields[id];
  if (id === "pan" && variant === "correction")
    questions = [
      name,
      phone,
      dob,
      gender,
      parent,
      address,
      pin,
      email,
      detail(
        "क्या बदलना है और नया सही विवरण (पैन नंबर न लिखें)|Fields to change and correct values (no PAN number)",
      ),
      field("सुधार का उपलब्ध प्रमाण|Available proof for correction"),
    ];
  if (id === "pan" && variant === "reprint")
    questions = [
      name,
      phone,
      dob,
      address,
      pin,
      email,
      select(
        "पंजीकृत पता सही है?|Is the registered address current?",
        "हाँ|Yes",
        "नहीं, पहले सुधार चाहिए|No, correct it first",
      ),
    ];
  if (!["income", "caste", "domicile", "pan"].includes(id))
    questions = [name, phone, ...questions];
  return {
    enabled: true,
    visits: true,
    fields: questions,
    steps: [
      {
        label: ["जानकारी की जाँच", "Reviewing details"],
        paid: false,
        owner: false,
      },
      {
        label: ["सहायता की तैयारी", "Preparing assistance"],
        paid: false,
        owner: false,
      },
    ],
  };
}
