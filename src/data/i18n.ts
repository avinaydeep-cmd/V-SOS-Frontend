import { LanguageCode } from '../types/bikesos';

export const TRANSLATIONS: Record<
  LanguageCode,
  {
    greeting: string;
    bikeStopped: string;
    sosSubtitle: string;
    sosButtonLabel: string;
    tapForHelp: string;
    serviceAction: string;
    buyAction: string;
    sparesAction: string;
    sellAction: string;
    navHome: string;
    navService: string;
    navHistory: string;
    navMarket: string;
    navProfile: string;
    aiDoctorTitle: string;
    aiDoctorDesc: string;
    upcomingReminder: string;
    nearbyGarages: string;
    switchVehicle: string;
    bookService: string;
    feeDisclaimer: string;
  }
> = {
  en: {
    greeting: 'Good evening',
    bikeStopped: 'Bike stopped? Need roadside help?',
    sosSubtitle: 'One tap sends your GPS location to the nearest SOS-enabled garage.',
    sosButtonLabel: 'SOS',
    tapForHelp: 'Tap for roadside help',
    serviceAction: 'Service',
    buyAction: 'Buy',
    sparesAction: 'Spares',
    sellAction: 'Sell',
    navHome: 'Home',
    navService: 'Service',
    navHistory: 'History',
    navMarket: 'Market',
    navProfile: 'Profile',
    aiDoctorTitle: 'AI Bike Doctor',
    aiDoctorDesc: 'Describe symptoms or inspect 3D engine components',
    upcomingReminder: 'Service Reminder',
    nearbyGarages: 'SOS-Ready Garages Nearby',
    switchVehicle: 'Switch Vehicle',
    bookService: 'Book Service',
    feeDisclaimer: '₹50 BIKE SOS fee (refunded if unserved) · ₹250 first 5 km + ₹10/km paid to garage',
  },
  te: {
    greeting: 'శుభ సాయంత్రం',
    bikeStopped: 'బైక్ ఆగిపోయిందా? రోడ్‌సైడ్ సహాయం కావాలా?',
    sosSubtitle: 'ఒక్క ట్యాప్‌తో మీ GPS లొకేషన్ సమీపంలోని గ్యారేజీకి పంపబడుతుంది.',
    sosButtonLabel: 'SOS',
    tapForHelp: 'సహాయం కోసం నొక్కండి',
    serviceAction: 'సర్వీస్',
    buyAction: 'కొనుగోలు',
    sparesAction: 'స్పేర్స్',
    sellAction: 'అమ్మకం',
    navHome: 'హోమ్',
    navService: 'సర్వీస్',
    navHistory: 'హిస్టరీ',
    navMarket: 'మార్కెట్',
    navProfile: 'ప్రొఫైల్',
    aiDoctorTitle: 'AI బైక్ డాక్టర్',
    aiDoctorDesc: 'సమస్యను చెప్పండి లేదా 3D ఇంజిన్ భాగాలను చూడండి',
    upcomingReminder: 'సర్వీస్ రిమైండర్',
    nearbyGarages: 'సమీపంలోని SOS గ్యారేజీలు',
    switchVehicle: 'బైక్ మార్చండి',
    bookService: 'సర్వీస్ బుక్ చేయండి',
    feeDisclaimer: '₹50 BIKE SOS ఫీజు (సహాయం అందకపోతే వాపసు) · మొదటి 5 కి.మీ ₹250 + అదనపు కి.మీ ₹10',
  },
  hi: {
    greeting: 'शुभ संध्या',
    bikeStopped: 'बाइक रुक गई? रोडसाइड मदद चाहिए?',
    sosSubtitle: 'एक टैप से आपका GPS लोकेशन नजदीकी SOS गैराज को भेजा जाता है।',
    sosButtonLabel: 'SOS',
    tapForHelp: 'मदद के लिए टैप करें',
    serviceAction: 'सर्विस',
    buyAction: 'खरीदें',
    sparesAction: 'स्पेयर्स',
    sellAction: 'बेचें',
    navHome: 'होम',
    navService: 'सर्विस',
    navHistory: 'इतिहास',
    navMarket: 'मार्केट',
    navProfile: 'प्रोफाइल',
    aiDoctorTitle: 'AI बाइक डॉक्टर',
    aiDoctorDesc: 'लक्षण बताएं या 3D इंजन पार्ट्स की जांच करें',
    upcomingReminder: 'सर्विस रिमाइंडर',
    nearbyGarages: 'नजदीकी SOS गैराज',
    switchVehicle: 'वाहन बदलें',
    bookService: 'सर्विस बुक करें',
    feeDisclaimer: '₹50 BIKE SOS शुल्क (सेवा न मिलने पर रिफंड) · पहले 5 किमी ₹250 + ₹10/किमी गैराज को',
  },
};
