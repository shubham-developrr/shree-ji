// Each pair contains the Hindi text first, then its English translation.
// A blank URL means the correct provider depends on the customer's account or booking.
export type Service = {
  id: string;
  hi: string;
  en: string;
  group: number;
  aliases: string;
  url: string;
  docs: [string, string][];
  info: [string, string];
};

const eSathi = "https://esathi.up.gov.in/citizenservices/login/login.aspx";
const civilRegistration = "https://dc.crsorgi.gov.in/crs/home";

export const services: Service[] = [
  {
    id: "income",
    hi: "आय प्रमाण पत्र",
    en: "Income certificate",
    group: 0,
    aliases:
      "आय प्रमाणपत्र आमदनी aay ay aay praman patra income certificate edistrict e sathi",
    url: eSathi,
    docs: [
      [
        "आवेदक की फ़ोटो और स्वप्रमाणित घोषणा पत्र",
        "Applicant photo and self-certified declaration",
      ],
      ["राशन कार्ड की प्रति", "Copy of ration card"],
      ["नौकरी करते हैं तो हाल की वेतन पर्ची", "Recent payslip if salaried"],
    ],
    info: [
      "परिवार की आय के सभी स्रोत लिख लें। अपनी तहसील चुनकर ई-साथी पर आवेदन करें। आधार सत्यापन आधिकारिक माध्यम से ही करें।",
      "List all sources of family income. Select your tehsil when applying on eSathi. Complete Aadhaar verification only through the official process.",
    ],
  },
  {
    id: "caste",
    hi: "जाति प्रमाण पत्र",
    en: "Caste certificate",
    group: 0,
    aliases:
      "जाति प्रमाणपत्र जाती अनुसूचित पिछड़ा वर्ग jati jaati jati praman patra sc st obc edistrict",
    url: eSathi,
    docs: [
      [
        "आवेदक का फोटो और स्वप्रमाणित घोषणा पत्र",
        "Applicant photo and self-certified declaration",
      ],
      ["जाति से संबंधित प्रमाण", "Supporting document for caste"],
      ["पहचान और निवास के प्रमाण", "Proof of identity and residence"],
    ],
    info: [
      "पहले पूछ लें कि संस्था को किस प्रारूप में प्रमाण पत्र चाहिए। ई-साथी पर सही श्रेणी चुनें और आधार सत्यापन आधिकारिक माध्यम से करें।",
      "Check which certificate format the receiving institution accepts. Select the correct category on eSathi and use the official Aadhaar verification process.",
    ],
  },
  {
    id: "domicile",
    hi: "निवास प्रमाण पत्र",
    en: "Domicile certificate",
    group: 0,
    aliases:
      "अधिवास आवास मूल निवास प्रमाणपत्र niwas nivas niwas praman patra adhivas residence address edistrict",
    url: eSathi,
    docs: [
      [
        "आवेदक की फ़ोटो और स्वप्रमाणित घोषणा पत्र",
        "Applicant photo and self-certified declaration",
      ],
      [
        "राशन कार्ड की प्रति या बिजली का बिल",
        "Copy of ration card or electricity bill",
      ],
      ["मतदाता पहचान पत्र की प्रति", "Copy of voter ID"],
      ["विद्यार्थी हैं तो शैक्षिक प्रमाण पत्र", "Education certificate if studying"],
    ],
    info: [
      "ई-साथी पर इस सेवा का नाम “अधिवास प्रमाणपत्र” भी है। अपने पते की तहसील जाँचें। आधार सत्यापन आधिकारिक माध्यम से ही करें।",
      "eSathi also lists this as “अधिवास प्रमाणपत्र”. Check the tehsil for your address. Complete Aadhaar verification only through the official process.",
    ],
  },
  {
    id: "pan",
    hi: "पैन कार्ड",
    en: "PAN card",
    group: 1,
    aliases:
      "पेन कार्ड नया पैन सुधार ई-पैन pan card pancard new correction update reprint e pan epan permanent account number",
    url: "https://www.incometax.gov.in/iec/foportal/hi",
    docs: [
      [
        "सामान्य आवेदन के लिए पहचान, पते और जन्मतिथि के मान्य प्रमाण",
        "Accepted identity, address and birth date proofs for a standard application",
      ],
      [
        "सुधार के लिए मौजूदा पैन और सही विवरण का प्रमाण",
        "Existing PAN and supporting proof for a correction",
      ],
      [
        "दोबारा छपाई के लिए मौजूदा पैन और पंजीकृत पते की जाँच",
        "For a reprint, have the existing PAN ready and check the registered address",
      ],
    ],
    info: [
      "पहली बार पैन बनवा रहे हैं तो आयकर विभाग की निःशुल्क तत्काल ई-पैन सेवा की पात्रता जाँचें। पैन पहले से है तो सुधार या दोबारा छपाई चुनें।",
      "First-time applicants can check eligibility for the Income Tax Department’s free Instant e-PAN. If you have a PAN, choose correction or reprint.",
    ],
  },
  {
    id: "birth",
    hi: "जन्म प्रमाण पत्र",
    en: "Birth certificate",
    group: 0,
    aliases:
      "जन्म प्रमाणपत्र जन्म पंजीकरण janam janm praman patra birth registration nagar nigam crs",
    url: civilRegistration,
    docs: [
      [
        "सुधार के लिए पुराना प्रमाण पत्र और सही विवरण का प्रमाण",
        "For corrections, bring the existing certificate and proof of the correct details",
      ],
      ["जन्म की तारीख और स्थान", "Date and place of birth"],
      [
        "अस्पताल की जन्म रिपोर्ट या स्थानीय रजिस्ट्रार का माँगा हुआ प्रमाण",
        "Hospital birth report or evidence requested by the local registrar",
      ],
      [
        "पहले से पंजीकृत है तो पंजीकरण संख्या",
        "Registration number if already registered",
      ],
    ],
    info: [
      "जन्म जहाँ हुआ, वहीं के रजिस्ट्रार से संपर्क करें। अस्पताल से पहले पता करें कि जन्म दर्ज हो चुका है या नहीं। दर्ज है तो प्रमाण पत्र की प्रति माँगें।",
      "Contact the registrar where the birth took place. Check whether the hospital has already registered it. If so, request a copy of the certificate.",
    ],
  },
  {
    id: "death",
    hi: "मृत्यु प्रमाण पत्र",
    en: "Death certificate",
    group: 0,
    aliases:
      "मृत्यु प्रमाणपत्र मृत्यु पंजीकरण निधन मरण mrityu mrittyu mrityu praman patra death registration crs",
    url: civilRegistration,
    docs: [
      [
        "सुधार के लिए पुराना प्रमाण पत्र और सही विवरण का प्रमाण",
        "For corrections, bring the existing certificate and proof of the correct details",
      ],
      [
        "मृतक का सही नाम, मृत्यु की तारीख और स्थान",
        "Full name of the deceased, date and place of death",
      ],
      [
        "अस्पताल की रिपोर्ट या स्थानीय रजिस्ट्रार का माँगा हुआ प्रमाण",
        "Hospital report or evidence requested by the local registrar",
      ],
      [
        "पहले से पंजीकृत है तो पंजीकरण संख्या",
        "Registration number if already registered",
      ],
    ],
    info: [
      "मृत्यु जहाँ हुई, वहीं के रजिस्ट्रार से पंजीकरण की स्थिति पूछें। घर पर मृत्यु हुई हो तो रजिस्ट्रार से ज़रूरी प्रमाणों की सूची लें।",
      "Check registration with the registrar where the death occurred. For a death at home, ask that registrar which records are needed.",
    ],
  },
  {
    id: "voter",
    hi: "मतदाता पहचान पत्र",
    en: "Voter ID",
    group: 1,
    aliases:
      "वोटर आईडी वोटर कार्ड निर्वाचन चुनाव मतदाता सूची voter card epic election new registration form 6 form 8",
    url: "https://voters.eci.gov.in/",
    docs: [
      [
        "नए पंजीकरण के लिए फोटो, आयु और पते के प्रमाण",
        "Photo, age and address proofs for new registration",
      ],
      [
        "बदलाव के लिए मतदाता पहचान संख्या और संबंधित प्रमाण",
        "Voter ID number and supporting proof for a change",
      ],
    ],
    info: [
      "पहले मतदाता सूची में अपना नाम खोजें। नए मतदाता के लिए फॉर्म 6 और पता बदलने या गलती सुधारने के लिए फॉर्म 8 चुनें।",
      "Search the electoral roll first. Use Form 6 for a new voter and Form 8 to move an existing registration or correct details.",
    ],
  },
  {
    id: "aadhaar",
    hi: "आधार कार्ड",
    en: "Aadhaar card",
    group: 1,
    aliases:
      "आधार सेवा केंद्र आधार अपडेट आधार सुधार नामांकन aadhar card adhar uidai enrolment enrollment address mobile biometric",
    url: "https://uidai.gov.in/hi/aadhaar-seva-kendra",
    docs: [
      [
        "काम के अनुसार UIDAI की सूची से मान्य मूल दस्तावेज़",
        "Original documents accepted by UIDAI for your request",
      ],
      [
        "पहले आवेदन किया है तो नामांकन या अपडेट की पावती",
        "Enrolment or update slip for an earlier request",
      ],
    ],
    info: [
      "नामांकन या बायोमेट्रिक बदलाव के लिए UIDAI की सूची से अधिकृत आधार केंद्र चुनें। इस वेबसाइट पर आधार नंबर, ओटीपी या आधार की प्रति न भेजें।",
      "For enrolment or biometric changes, find an authorised centre through UIDAI. Do not send your Aadhaar number, OTP or Aadhaar copy through this website.",
    ],
  },
  {
    id: "passport",
    hi: "पासपोर्ट",
    en: "Passport",
    group: 1,
    aliases:
      "पासपोर्ट सेवा नवीनीकरण पासपोर्ट अपॉइंटमेंट passport seva fresh reissue renewal appointment psk",
    url: "https://services1.passportindia.gov.in/psp/Apply",
    docs: [
      [
        "जन्मतिथि और वर्तमान पते के मान्य प्रमाण",
        "Accepted proof of birth date and current address",
      ],
      [
        "दोबारा जारी कराने के लिए पुराना पासपोर्ट, यदि उपलब्ध हो",
        "Previous passport, if available, for a reissue",
      ],
    ],
    info: [
      "पासपोर्ट सेवा पर नया पासपोर्ट या दोबारा जारी करने का विकल्प चुनें। दस्तावेज़ों की सूची जाँचें और तय समय पर मूल दस्तावेज़ लेकर जाएँ।",
      "Choose fresh issue or reissue on Passport Seva. Check the document list and take the originals to your appointment.",
    ],
  },
  {
    id: "licence",
    hi: "ड्राइविंग लाइसेंस",
    en: "Driving licence",
    group: 1,
    aliases:
      "लर्निंग लाइसेंस ड्राइविंग लाइसेन्स परिवहन सारथी आरटीओ वाहन driving license dl ll learner renewal sarathi parivahan rto",
    url: "https://sarathi.parivahan.gov.in/sarathiservice/stateSelection.do",
    docs: [
      [
        "नए आवेदन के लिए आयु और पते के प्रमाण",
        "Age and address proofs for a new application",
      ],
      [
        "काम के अनुसार लर्नर या मौजूदा ड्राइविंग लाइसेंस",
        "Learner’s or existing driving licence, as applicable",
      ],
    ],
    info: [
      "सारथी पर उत्तर प्रदेश चुनें। लर्नर लाइसेंस, ड्राइविंग लाइसेंस या नवीनीकरण में अपना काम चुनकर जाँचें कि टेस्ट या अपॉइंटमेंट कब है।",
      "Select Uttar Pradesh on Sarathi. Choose a learner’s licence, driving licence or renewal and check the test or appointment details.",
    ],
  },
  {
    id: "itr",
    hi: "आयकर रिटर्न",
    en: "Income tax return",
    group: 1,
    aliases:
      "आईटीआर इनकम टैक्स आयकर विवरणी रिटर्न दाखिल itr income tax return filing e filing form 16 ais",
    url: "https://www.incometax.gov.in/iec/foportal/hi",
    docs: [
      [
        "संबंधित वर्ष की आय और ब्याज का ब्योरा",
        "Income and interest records for the relevant year",
      ],
      [
        "लागू हो तो फॉर्म 16 और कटे हुए कर का विवरण",
        "Form 16 and tax deduction records, if applicable",
      ],
    ],
    info: [
      "आयकर पोर्टल पर वर्ष और आय का ब्योरा मिलाएँ। रिटर्न दाखिल करने के बाद सत्यापन पूरा करें और पावती रखें। पासवर्ड अपने पास रखें।",
      "Check the year and income details on the tax portal. Verify your filed return and save the acknowledgement. Keep your password private.",
    ],
  },
  {
    id: "kisan",
    hi: "पीएम-किसान सम्मान निधि",
    en: "PM-KISAN Samman Nidhi",
    group: 2,
    aliases:
      "किसान योजना किसान निधि किसान किस्त कृषि खेती pm kisan pmkisan samman nidhi farmer registration installment ekyc",
    url: "https://pmkisan.gov.in/",
    docs: [
      [
        "नए आवेदन के लिए भूमि का विवरण और बैंक पासबुक",
        "Land records and bank passbook for new registration",
      ],
      [
        "स्थिति देखने के लिए किसान पंजीकरण संख्या, यदि उपलब्ध हो",
        "Farmer registration number for tracking, if available",
      ],
    ],
    info: [
      "पीएम-किसान पोर्टल पर नए पंजीकरण या किस्त की स्थिति का विकल्प चुनें। ई-केवाईसी आधिकारिक पोर्टल या अधिकृत केंद्र पर ही करें।",
      "Choose registration or payment status on PM-KISAN. Complete e-KYC only on the official portal or at an authorised centre.",
    ],
  },
  {
    id: "pension",
    hi: "सामाजिक पेंशन",
    en: "Social pension schemes",
    group: 2,
    aliases:
      "वृद्धावस्था बुजुर्ग विधवा निराश्रित महिला दिव्यांग विकलांग पेंशन vidhwa vridha divyang old age widow disability pension sspy",
    url: "https://sspy-up.gov.in/HindiPages/index_h.aspx",
    docs: [
      [
        "योजना के अनुसार उम्र, निवास और आय के प्रमाण",
        "Age, residence and income proofs as required by the scheme",
      ],
      [
        "बैंक पासबुक और योजना में माँगा गया विशेष प्रमाण",
        "Bank passbook and any scheme-specific certificate",
      ],
    ],
    info: [
      "उत्तर प्रदेश के पेंशन पोर्टल पर वृद्धावस्था, निराश्रित महिला या दिव्यांग पेंशन चुनें। पहले से आवेदन किया है तो उसकी स्थिति जाँचें।",
      "Choose old age, destitute women’s or disability pension on the UP portal. If you already applied, check that application’s status.",
    ],
  },
  {
    id: "transfer",
    hi: "पैसे भेजना",
    en: "Money transfer",
    group: 3,
    aliases:
      "मनी ट्रांसफर धन हस्तांतरण पैसा भेजें पैसे भेजें paise bhejna money transfer remittance bank upi neft imps",
    url: "https://www.npci.org.in/what-we-do/upi/faqs",
    docs: [
      [
        "पैसे पाने वाले का सही नाम और भेजी जाने वाली राशि",
        "Recipient’s correct name and transfer amount",
      ],
      [
        "तरीके के अनुसार यूपीआई आईडी या बैंक और शाखा का विवरण",
        "UPI ID or bank and branch details for the chosen method",
      ],
    ],
    info: [
      "अपने बैंक या अधिकृत सेवा पर ही पैसे भेजें। पुष्टि से पहले नाम और राशि मिलाएँ। पैसे पाने के लिए यूपीआई पिन डालने की ज़रूरत नहीं होती।",
      "Use your bank or an authorised service. Check the recipient and amount before confirming. You never need a UPI PIN to receive money.",
    ],
  },
  {
    id: "account",
    hi: "बैंक खाता खोलना",
    en: "Open a bank account",
    group: 3,
    aliases:
      "बचत खाता चालू खाता बैंक अकाउंट खाता खुलवाना khata bank account opening savings current kyc",
    url: "",
    docs: [
      [
        "बैंक की सूची के अनुसार पहचान और पते के प्रमाण",
        "Identity and address documents accepted by the bank",
      ],
      [
        "पैन या बैंक का निर्धारित घोषणा पत्र, जहाँ लागू हो",
        "PAN or the declaration specified by the bank, where applicable",
      ],
    ],
    info: [
      "बैंक से न्यूनतम बैलेंस, कार्ड शुल्क और खाते की सुविधाएँ पूछें। मूल दस्तावेज़ बैंक या उसके अधिकृत प्रतिनिधि को ही दिखाएँ।",
      "Ask the bank about minimum balance, card charges and account features. Show originals only to the bank or its authorised representative.",
    ],
  },
  {
    id: "insurance",
    hi: "बीमा सहायता",
    en: "Insurance assistance",
    group: 3,
    aliases:
      "बीमा पॉलिसी प्रीमियम दावा जीवन स्वास्थ्य वाहन बीमा bima insurance life health vehicle policy renewal claim",
    url: "",
    docs: [
      ["बीमा कंपनी और बीमा का प्रकार", "Insurer and type of cover"],
      [
        "नवीनीकरण या दावे के लिए मौजूदा पॉलिसी",
        "Existing policy for a renewal or claim",
      ],
    ],
    info: [
      "कंपनी से लिखित में पूछें कि बीमा में क्या शामिल है, क्या बाहर है और कितना प्रीमियम देना होगा। दावे के लिए कंपनी का आधिकारिक माध्यम चुनें।",
      "Ask the insurer for written details of cover, exclusions and premiums. Use the insurer’s official channel for a claim.",
    ],
  },
  {
    id: "deposit",
    hi: "सावधि जमा (एफडी)",
    en: "Fixed deposit (FD)",
    group: 3,
    aliases:
      "फिक्स्ड डिपॉजिट फिक्स डिपॉजिट ब्याज सावधि जमा एफ डी fd term deposit fixed deposit bank interest",
    url: "",
    docs: [
      ["जमा की जाने वाली राशि और अवधि", "Amount and preferred deposit term"],
      [
        "नवीनीकरण के लिए पुरानी एफडी की रसीद",
        "Current deposit receipt for renewal",
      ],
    ],
    info: [
      "बैंक से ब्याज दर, अवधि पूरी होने पर मिलने वाली राशि और समय से पहले पैसे निकालने की शर्तें पूछें। जमा की रसीद बैंक से लें।",
      "Ask your bank about the interest rate, maturity amount and terms for early withdrawal. Get the deposit receipt from the bank.",
    ],
  },
  {
    id: "loan",
    hi: "ऋण आवेदन",
    en: "Loan application",
    group: 3,
    aliases:
      "लोन कर्ज़ कर्ज ऋण किस्त ईएमआई rin karz personal home business bank loan emi credit",
    url: "",
    docs: [
      ["ऋण का उद्देश्य और ज़रूरी राशि", "Purpose and amount of the loan"],
      [
        "ऋणदाता की सूची के अनुसार आय और पहचान के प्रमाण",
        "Income and identity proofs requested by the lender",
      ],
    ],
    info: [
      "ऋणदाता से किस्त, सालाना लागत, शुल्क और कुल चुकाई जाने वाली राशि लिखित में लें। मंज़ूरी का निर्णय ऋणदाता करता है।",
      "Get the instalment, annual cost, fees and total repayment in writing. The lender decides whether to approve the loan.",
    ],
  },
  {
    id: "banking",
    hi: "डिजिटल बैंकिंग",
    en: "Digital banking",
    group: 3,
    aliases:
      "ऑनलाइन बैंकिंग नेट बैंकिंग मोबाइल बैंकिंग यूपीआई upi internet banking mobile banking net banking payment help",
    url: "https://www.npci.org.in/fraud-awareness",
    docs: [
      [
        "बैंक का नाम और जिस सुविधा में मदद चाहिए उसका नाम",
        "Bank name and the feature you need help with",
      ],
      [
        "समस्या हो तो निजी जानकारी हटाकर त्रुटि का संदेश",
        "If there is an error, note the message without private details",
      ],
    ],
    info: [
      "अपने फ़ोन पर बैंक का आधिकारिक ऐप ही खोलें। पिन, पासवर्ड, सीवीवी या ओटीपी किसी को न बताएँ। अनजान लेनदेन की सूचना तुरंत बैंक को दें।",
      "Use the bank’s official app on your own phone. Never share a PIN, password, CVV or OTP. Report unfamiliar transactions to your bank immediately.",
    ],
  },
  {
    id: "electricity",
    hi: "बिजली बिल भुगतान",
    en: "Electricity bill payment",
    group: 4,
    aliases:
      "विद्युत बिल बिजली का बिल मीटर bijli bill light bill power electricity uppcl puvvnl",
    url: "https://consumer.uppcl.org/wss/pay_bill",
    docs: [
      [
        "हाल का बिजली बिल या उस पर छपी खाता संख्या",
        "Recent electricity bill or the account number on it",
      ],
      [
        "बिल पर लिखा बिजली वितरण कंपनी का नाम",
        "Distribution company shown on the bill",
      ],
    ],
    info: [
      "यूपीपीसीएल पर वितरण कंपनी चुनें और खाता संख्या डालें। नाम, बकाया और अंतिम तारीख मिलाकर भुगतान करें। रसीद सहेजें।",
      "Select your distribution company and enter the account number on UPPCL. Check the name, balance and due date before payment. Save the receipt.",
    ],
  },
  {
    id: "water",
    hi: "पानी का बिल और जलकर",
    en: "Water bill and water tax",
    group: 4,
    aliases:
      "जलकल जल कर पेयजल सीवर जलकर पानी बिल नगर निगम वाराणसी pani ka bill jal kal jalkal water tax sewer varanasi",
    url: "https://www.jalkalvaranasi.org/",
    docs: [
      ["पिछला बिल या जलकर की रसीद", "Previous bill or water tax receipt"],
      [
        "बिल पर छपा मकान या उपभोक्ता नंबर और वार्ड",
        "House or consumer number and ward shown on the bill",
      ],
    ],
    info: [
      "वाराणसी नगर निगम क्षेत्र में जलकल के रिकॉर्ड से मकान का पता और बकाया मिलाएँ। बाहर के पते के लिए बिल जारी करने वाले स्थानीय निकाय से संपर्क करें।",
      "Within Varanasi municipal limits, check the property address and dues with Jal Kal. Elsewhere, contact the local body that issued your bill.",
    ],
  },
  {
    id: "gas",
    hi: "गैस बिल और सिलेंडर बुकिंग",
    en: "Gas bill and cylinder booking",
    group: 4,
    aliases:
      "रसोई गैस एलपीजी पाइप गैस सिलिंडर बुकिंग रिफिल gas bill lpg png cylinder booking refill",
    url: "",
    docs: [
      ["गैस कंपनी और वितरक का नाम", "Gas supplier and distributor name"],
      ["उपभोक्ता संख्या या पिछला गैस बिल", "Consumer number or previous gas bill"],
    ],
    info: [
      "सिलेंडर के लिए अपनी गैस एजेंसी से पिछली बुकिंग की स्थिति जाँचें। पाइप गैस के लिए बिल पर दी गई कंपनी को ही भुगतान करें।",
      "For LPG, check your last booking with the distributor before ordering again. For piped gas, pay the provider named on your bill.",
    ],
  },
  {
    id: "mobile",
    hi: "मोबाइल रिचार्ज",
    en: "Mobile recharge",
    group: 4,
    aliases:
      "फ़ोन रिचार्ज फोन बैलेंस डेटा पैक प्रीपेड पोस्टपेड मोबाइल बिल mobile phone recharge prepaid postpaid data pack",
    url: "",
    docs: [
      [
        "रिचार्ज वाला नंबर और मोबाइल कंपनी",
        "Mobile number to recharge and network operator",
      ],
      ["मनचाहा पैक या पोस्टपेड बिल", "Preferred plan or postpaid bill"],
    ],
    info: [
      "नंबर दोबारा मिलाएँ। पैक की कीमत, डेटा और वैधता देखकर पुष्टि करें। रिचार्ज अटका है तो दोबारा भुगतान से पहले कंपनी से स्थिति पूछें।",
      "Double-check the number, price, data allowance and validity. If a recharge is pending, check with the operator before paying again.",
    ],
  },
  {
    id: "dth",
    hi: "डीटीएच रिचार्ज",
    en: "DTH recharge",
    group: 4,
    aliases:
      "डी टी एच डिश टीवी सेट टॉप बॉक्स टीवी रिचार्ज dth dish tv set top box recharge subscriber",
    url: "",
    docs: [
      ["डीटीएच कंपनी का नाम", "DTH provider name"],
      [
        "ग्राहक आईडी या पंजीकृत मोबाइल नंबर",
        "Subscriber ID or registered mobile number",
      ],
    ],
    info: [
      "टीवी स्क्रीन या पिछली रसीद से ग्राहक आईडी मिलाएँ। पैक में शामिल चैनल, कीमत और अगली रिचार्ज तारीख जाँच लें।",
      "Check the subscriber ID on your TV or previous receipt. Confirm the channels, pack price and next recharge date.",
    ],
  },
  {
    id: "broadband",
    hi: "इंटरनेट बिल भुगतान",
    en: "Broadband bill payment",
    group: 4,
    aliases:
      "ब्रॉडबैंड वाईफाई वाई फाई फाइबर इंटरनेट बिल broadband internet bill wifi wi fi fibre fiber",
    url: "",
    docs: [
      ["इंटरनेट कंपनी का नाम और ग्राहक आईडी", "Internet provider and customer ID"],
      [
        "हाल का बिल या पिछली भुगतान रसीद",
        "Current bill or previous payment receipt",
      ],
    ],
    info: [
      "कंपनी के पोर्टल पर कनेक्शन का पता, बिल की अवधि और देय राशि जाँचें। बिल भरने के लिए अपना वाईफाई पासवर्ड साझा न करें।",
      "Check the connection address, billing period and balance on your provider’s portal. Keep your Wi-Fi password private.",
    ],
  },
  {
    id: "train",
    hi: "रेल टिकट",
    en: "Train tickets",
    group: 5,
    aliases:
      "ट्रेन टिकट रेलवे आरक्षण तत्काल पीएनआर rail railway train ticket booking irctc tatkal pnr",
    url: "https://www.irctc.co.in/nget/train-search",
    docs: [
      [
        "यात्रा की तारीख, दोनों स्टेशन और यात्रा की श्रेणी",
        "Travel date, origin and destination stations, and class",
      ],
      ["यात्रियों के सही नाम और उम्र", "Passenger names and ages"],
    ],
    info: [
      "वाराणसी जंक्शन और बनारस अलग स्टेशन हैं। टिकट लेने से पहले चढ़ने का स्टेशन, तारीख और सीट की स्थिति जाँचें। बुकिंग के बाद पीएनआर रखें।",
      "Varanasi Junction and Banaras are different stations. Check your boarding station, date and seat status before booking. Keep the PNR.",
    ],
  },
  {
    id: "bus",
    hi: "बस टिकट",
    en: "Bus tickets",
    group: 5,
    aliases:
      "रोडवेज बस आरक्षण बस बुकिंग upsrtc roadways bus ticket reservation booking",
    url: "https://www.onlineupsrtc.co.in/",
    docs: [
      [
        "यात्रा की तारीख, चढ़ने और उतरने का स्थान",
        "Travel date, boarding point and destination",
      ],
      [
        "यात्री का नाम और टिकट पाने का संपर्क नंबर",
        "Passenger name and contact number for the ticket",
      ],
    ],
    info: [
      "यूपी रोडवेज की बस के लिए प्रस्थान का समय, सही बस अड्डा और किराया मिलाएँ। बुकिंग से पहले टिकट रद्द करने की शर्तें पढ़ें।",
      "For a UPSRTC bus, check the departure time, exact bus stand and fare. Read the cancellation terms before booking.",
    ],
  },
  {
    id: "flight",
    hi: "हवाई टिकट",
    en: "Flight tickets",
    group: 5,
    aliases:
      "फ्लाइट टिकट हवाई जहाज विमान यात्रा एयर टिकट air ticket flight booking airline airport",
    url: "",
    docs: [
      [
        "यात्रा की तारीख और दोनों हवाई अड्डों के नाम",
        "Travel date and departure and arrival airports",
      ],
      [
        "यात्री का नाम, जैसा पहचान पत्र में है",
        "Passenger name exactly as on the travel ID",
      ],
    ],
    info: [
      "एयरलाइन से सामान की सीमा, कुल किराया और तारीख बदलने का शुल्क जाँचें। विदेश यात्रा से पहले पासपोर्ट और वीज़ा की शर्तें भी देखें।",
      "Check baggage allowance, total fare and change fees with the airline. For international travel, also check passport and visa requirements.",
    ],
  },
];
