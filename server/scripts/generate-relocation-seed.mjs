// Generates server/src/data/relocation-seed.json.
//
// Every neighbourhood and office hub has approximate coordinates. Commute time and monthly travel cost to each hub in
// the same metro region are derived from distance, typical peak-hour speeds and metro access, then a few well-known
// routes are refined by hand. Rents are typical market ranges. Each neighbourhood carries a simple safety rating
// (safe / ok / not_so_safe) with the reasons behind it.
//
// Run: npm run seed:generate -w server
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../src/data/relocation-seed.json");
const UPDATED = "2026-10-13";
const WORK_TRIPS = 44; // 22 working days, both ways

const r = (x, step = 500) => Math.round(x / step) * step;
const range = (mid, lo, hi, step = 500) => ({ min: r(mid * lo, step), max: r(mid * hi, step) });
const to5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const season = (lo, hi, humidity, rainfall) => ({ tempC: { min: lo, max: hi }, humidity, rainfall });
const climates = {
  ncr: { label: "Typical seasonal range", summer: season(27, 43, "moderate", "low"), monsoon: season(26, 36, "high", "moderate"), winter: season(5, 21, "moderate", "low") },
  pune: { label: "Typical seasonal range", summer: season(22, 38, "low", "low"), monsoon: season(21, 29, "high", "high"), winter: season(10, 30, "low", "low") },
  hyd: { label: "Typical seasonal range", summer: season(26, 40, "moderate", "low"), monsoon: season(23, 32, "high", "moderate"), winter: season(14, 30, "low", "low") },
  blr: { label: "Typical seasonal range", summer: season(21, 34, "moderate", "low"), monsoon: season(20, 28, "high", "moderate"), winter: season(14, 28, "moderate", "low") },
};

// Region settings: peak-hour road speed (km/h), metro speed, groceries and 1 BHK utilities (monthly mid).
const regions = {
  NCR: { climate: "ncr", road: 22, metro: 32, groc: 6500, util: 2600, metroFare: (km) => (km <= 2 ? 11 : km <= 5 ? 21 : km <= 12 ? 32 : km <= 21 ? 43 : km <= 32 ? 54 : 64) },
  Bengaluru: { climate: "blr", road: 16, metro: 32, groc: 6800, util: 2500, metroFare: (km) => Math.min(90, 10 + Math.round(km * 3)) },
  Pune: { climate: "pune", road: 20, metro: 30, groc: 6000, util: 2300, metroFare: (km) => Math.min(35, 10 + Math.round(km * 2)) },
  Hyderabad: { climate: "hyd", road: 22, metro: 32, groc: 6000, util: 2300, metroFare: (km) => Math.min(75, 10 + Math.round(km * 3)) },
};

// ---------------------------------------------------------------------------------------------------------------
// Office hubs: [name, city, lat, lng, metro access 0 none / 1 short ride away / 2 at the door]
// ---------------------------------------------------------------------------------------------------------------
const hubs = {
  NCR: [
    ["Connaught Place", "Delhi", 28.6315, 77.2167, 2], ["Nehru Place", "Delhi", 28.5494, 77.2519, 2], ["Aerocity", "Delhi", 28.5487, 77.1213, 2],
    ["Dwarka", "Delhi", 28.5523, 77.0583, 2], ["Okhla / Jasola", "Delhi", 28.5383, 77.2858, 2], ["Netaji Subhash Place", "Delhi", 28.6957, 77.1525, 2],
    ["Cyber City", "Gurugram", 28.4950, 77.0895, 2], ["Udyog Vihar", "Gurugram", 28.5062, 77.0798, 1], ["Golf Course Road", "Gurugram", 28.4560, 77.0990, 2],
    ["Sohna Road", "Gurugram", 28.4136, 77.0453, 0], ["Golf Course Extension Road", "Gurugram", 28.4013, 77.0732, 0], ["Manesar (IMT)", "Gurugram", 28.3540, 76.9390, 0],
    ["Sector 62", "Noida", 28.6270, 77.3650, 2], ["Sector 125-126", "Noida", 28.5440, 77.3300, 1], ["Sector 16 / Film City", "Noida", 28.5700, 77.3218, 2],
    ["Noida Expressway (Sector 132-144)", "Noida", 28.5017, 77.4032, 2], ["Greater Noida (Knowledge Park)", "Noida", 28.4744, 77.5040, 2],
  ],
  Bengaluru: [
    ["Whitefield (ITPL)", "Bengaluru", 12.9857, 77.7350, 2], ["Outer Ring Road (Bellandur)", "Bengaluru", 12.9260, 77.6800, 0], ["Manyata Tech Park", "Bengaluru", 13.0475, 77.6210, 0],
    ["Electronic City", "Bengaluru", 12.8450, 77.6600, 2], ["MG Road / CBD", "Bengaluru", 12.9750, 77.6070, 2], ["Koramangala", "Bengaluru", 12.9352, 77.6245, 0],
    ["Embassy Golf Links (Domlur)", "Bengaluru", 12.9530, 77.6430, 1], ["Bagmane Tech Park (CV Raman Nagar)", "Bengaluru", 12.9830, 77.6610, 1],
  ],
  Pune: [["Hinjewadi", "Pune", 18.5913, 73.7389, 0], ["Kharadi (EON)", "Pune", 18.5515, 73.9440, 0], ["Magarpatta", "Pune", 18.5150, 73.9270, 0], ["Baner", "Pune", 18.5590, 73.7868, 0]],
  Hyderabad: [["HITEC City", "Hyderabad", 17.4474, 78.3762, 2], ["Gachibowli", "Hyderabad", 17.4401, 78.3489, 0], ["Financial District", "Hyderabad", 17.4140, 78.3420, 0], ["Madhapur", "Hyderabad", 17.4483, 78.3915, 2]],
};

// ---------------------------------------------------------------------------------------------------------------
// Neighbourhoods: [name, city, lat, lng, 1 BHK rent mid, metro 0-2, amenity depth 1-3, safety, [reasons]]
// Safety: "safe" | "ok" | "not_so_safe". Reasons describe what drives it (lighting, footfall, transit, isolation).
// ---------------------------------------------------------------------------------------------------------------
const S = "safe", O = "ok", N = "not_so_safe";
const places = {
  NCR: [
    // Delhi - south
    ["Saket", "Delhi", 28.5245, 77.2066, 28000, 2, 3, S, ["Busy, well-lit main roads and malls open late", "Metro station within the area", "Mostly gated residential blocks"]],
    ["Malviya Nagar", "Delhi", 28.5355, 77.2100, 22000, 2, 3, S, ["Lively market until late evening", "Popular with working women and students", "Metro on the Yellow Line"]],
    ["Vasant Kunj", "Delhi", 28.5200, 77.1590, 30000, 1, 3, S, ["Gated DDA pockets with guards", "Some long, quiet stretches between sectors after dark", "Metro needs a short ride"]],
    ["Munirka", "Delhi", 28.5560, 77.1730, 14000, 2, 1, O, ["Very affordable and close to the metro", "Narrow, crowded lanes in the village area", "Busy until late but poorly lit inner lanes"]],
    ["Lajpat Nagar", "Delhi", 28.5677, 77.2433, 24000, 2, 3, S, ["Large market keeps streets busy until late", "Two metro lines", "Well-established residential area"]],
    ["Greater Kailash", "Delhi", 28.5480, 77.2380, 32000, 2, 3, S, ["Upscale, well-patrolled colonies", "Busy markets (M Block, N Block)", "Metro on the Magenta and Violet lines nearby"]],
    ["Kalkaji", "Delhi", 28.5390, 77.2590, 20000, 2, 2, S, ["Established colony with markets", "Close to Nehru Place and Okhla offices", "Metro interchange at Kalkaji Mandir"]],
    ["Mahipalpur", "Delhi", 28.5450, 77.1280, 14000, 1, 1, N, ["Hotel and highway area with transient crowds", "Stretches near the highway are deserted late at night", "Few family residential blocks"]],
    // Delhi - west and south-west
    ["Dwarka", "Delhi", 28.5823, 77.0500, 17000, 2, 3, S, ["Planned sectors with gated societies", "Blue Line metro across the sectors", "Wide, well-lit main roads; inner sector roads get quiet late"]],
    ["Palam", "Delhi", 28.5890, 77.0857, 11500, 2, 2, O, ["Affordable and on the Magenta Line", "Dense older colony with narrow lanes", "Next to the airport, so aircraft noise"]],
    ["Dwarka Mor", "Delhi", 28.6193, 77.0330, 11000, 2, 2, O, ["Blue Line direct to Dwarka and central Delhi", "Busy, congested main road", "Unplanned lanes behind the main road are dim at night"]],
    ["Uttam Nagar", "Delhi", 28.6210, 77.0560, 11000, 2, 1, O, ["Very affordable, two metro stations", "Crowded, congested market area", "Popular with students and first-job renters"]],
    ["Mahavir Enclave", "Delhi", 28.5950, 77.0710, 10500, 1, 1, O, ["Cheap rents close to Dwarka and Palam", "No metro inside the colony", "Narrow lanes; last-mile e-rickshaw needed late evening"]],
    ["Janakpuri", "Delhi", 28.6219, 77.0878, 19000, 2, 2, S, ["Planned colony with parks and markets", "Blue and Magenta Line interchange", "Well-lit main roads"]],
    ["Rajouri Garden", "Delhi", 28.6492, 77.1220, 20000, 2, 3, S, ["Busy commercial area open late", "Metro interchange", "Established residential blocks"]],
    ["Karol Bagh", "Delhi", 28.6519, 77.1909, 18000, 2, 2, O, ["Central and on the Blue Line", "Very crowded market", "Mixed commercial and residential lanes"]],
    // Delhi - north and east
    ["Rohini", "Delhi", 28.7158, 77.1148, 16000, 2, 2, S, ["Planned sectors with parks", "Red and Magenta Line metro", "Quiet inner roads late at night"]],
    ["Pitampura", "Delhi", 28.7036, 77.1325, 18000, 2, 2, S, ["Established family area", "Close to Netaji Subhash Place offices", "Metro on the Red Line"]],
    ["Laxmi Nagar", "Delhi", 28.6304, 77.2773, 13000, 2, 1, O, ["Affordable student hub on the Blue Line", "Very crowded, congested lanes", "Busy until late"]],
    ["Mayur Vihar Phase 1", "Delhi", 28.6046, 77.2940, 17000, 2, 2, S, ["Gated group housing societies", "Blue and Pink Line metro", "Easy reach to Noida offices"]],
    // Gurugram
    ["DLF Phase 1", "Gurugram", 28.4720, 77.0960, 32000, 2, 3, S, ["Gated, guarded residential blocks", "Rapid Metro access", "Close to Cyber City and Golf Course Road"]],
    ["DLF Phase 3", "Gurugram", 28.4920, 77.0950, 28000, 2, 3, S, ["Walkable to Cyber City", "Busy with office-goers until late", "Rapid Metro nearby"]],
    ["Sikanderpur", "Gurugram", 28.4810, 77.0930, 15000, 2, 1, O, ["Cheapest option next to Cyber City", "Urban village with narrow lanes", "Metro interchange at the door"]],
    ["Sushant Lok Phase 1", "Gurugram", 28.4640, 77.0780, 26000, 1, 3, S, ["Established residential blocks", "Markets and hospitals nearby", "Metro a short ride away"]],
    ["Sector 14", "Gurugram", 28.4730, 77.0420, 18000, 0, 2, S, ["Old Gurugram family area", "Busy market", "No metro; autos and cabs"]],
    ["South City 1", "Gurugram", 28.4580, 77.0700, 25000, 0, 3, S, ["Gated plotted colony", "Good markets and hospitals", "No metro; cabs and autos"]],
    ["Sector 46", "Gurugram", 28.4370, 77.0600, 22000, 0, 2, S, ["Residential sector with markets", "Near Sohna Road offices", "No metro"]],
    ["Sector 56", "Gurugram", 28.4237, 77.1046, 24000, 2, 3, S, ["Gated societies", "Rapid Metro on Golf Course Road", "Close to Golf Course Road offices"]],
    ["Nirvana Country (Sector 50)", "Gurugram", 28.4190, 77.0640, 24000, 0, 3, S, ["Gated township with security", "Near Sohna Road and Golf Course Extension", "No metro"]],
    ["Sohna Road (Sector 48-49)", "Gurugram", 28.4130, 77.0450, 20000, 0, 2, O, ["Many new societies and offices", "Some empty stretches after dark", "Heavy traffic, no metro"]],
    ["Golf Course Extension (Sector 65)", "Gurugram", 28.4013, 77.0732, 26000, 0, 3, O, ["New high-rise societies with security", "Roads between projects are isolated at night", "No metro"]],
    ["Palam Vihar", "Gurugram", 28.5050, 77.0420, 18000, 0, 2, S, ["Established family colony", "Close to Udyog Vihar and Dwarka", "No metro inside"]],
    ["New Gurgaon (Sector 82-86)", "Gurugram", 28.3920, 76.9550, 15000, 0, 2, O, ["Newer societies, lower rents", "Sparse public transport", "Long, isolated stretches on the way in"]],
    ["Manesar", "Gurugram", 28.3540, 76.9390, 12000, 0, 1, N, ["Industrial belt with few family areas", "Poor public transport late evening", "Highway stretches are deserted at night"]],
    // Noida, Ghaziabad, Greater Noida
    ["Sector 18", "Noida", 28.5700, 77.3210, 22000, 2, 3, S, ["Busy commercial hub open late", "Blue Line metro", "Malls and markets"]],
    ["Sector 15-16", "Noida", 28.5840, 77.3120, 18000, 2, 2, S, ["Established residential sectors", "Blue Line metro", "Near Film City offices"]],
    ["Sector 50", "Noida", 28.5720, 77.3640, 17000, 2, 2, S, ["Planned residential sector", "Aqua and Blue Line access", "Parks and markets"]],
    ["Sector 62", "Noida", 28.6270, 77.3650, 15000, 2, 2, S, ["Next to the IT offices", "Blue Line metro", "Busy with office-goers"]],
    ["Sector 76-78", "Noida", 28.5650, 77.3830, 16000, 2, 2, S, ["Large gated societies", "Aqua Line metro", "Good markets"]],
    ["Sector 137", "Noida", 28.5110, 77.4040, 16000, 2, 2, S, ["Gated societies on the Expressway", "Aqua Line metro", "Close to Expressway offices"]],
    ["Greater Noida West", "Noida", 28.6070, 77.4310, 11000, 0, 1, O, ["Affordable new societies", "No metro yet; long cab rides", "Quiet, under-developed stretches at night"]],
    ["Indirapuram", "Ghaziabad", 28.6460, 77.3690, 14000, 1, 2, S, ["Gated societies with security", "Close to Noida Sector 62", "Blue Line metro a short ride away"]],
    ["Greater Noida (Pari Chowk)", "Noida", 28.4660, 77.5130, 10000, 2, 2, O, ["Wide roads and lower rents", "Aqua Line metro", "Low footfall and isolated roads at night"]],
  ],
  Bengaluru: [
    ["Koramangala", "Bengaluru", 12.9352, 77.6245, 30000, 0, 3, S, ["Busy, well-lit with restaurants open late", "Popular with young professionals", "No metro yet; autos and cabs"]],
    ["HSR Layout", "Bengaluru", 12.9116, 77.6474, 26000, 1, 3, S, ["Planned layout with active streets", "Close to Outer Ring Road offices", "Yellow Line metro a short ride away"]],
    ["BTM Layout", "Bengaluru", 12.9166, 77.6101, 20000, 1, 2, S, ["Affordable and busy", "Many PGs for working women", "Yellow Line metro nearby"]],
    ["Indiranagar", "Bengaluru", 12.9784, 77.6408, 33000, 2, 3, S, ["Lively, well-lit main roads", "Purple Line metro", "Established residential area"]],
    ["Domlur", "Bengaluru", 12.9610, 77.6380, 26000, 1, 3, S, ["Central and close to Embassy Golf Links", "Established residential area", "Metro a short ride away"]],
    ["Whitefield", "Bengaluru", 12.9698, 77.7500, 22000, 2, 2, S, ["Large gated societies", "Purple Line metro", "Next to ITPL"]],
    ["Brookefield", "Bengaluru", 12.9670, 77.7170, 22000, 1, 2, S, ["Residential area between Whitefield and Marathahalli", "Gated apartments", "Metro a short ride away"]],
    ["Marathahalli", "Bengaluru", 12.9569, 77.7011, 20000, 0, 2, O, ["Affordable, many PGs", "Heavy traffic and crowded junction", "No metro"]],
    ["Bellandur", "Bengaluru", 12.9260, 77.6762, 24000, 0, 2, O, ["Walkable to ORR tech parks", "Gated societies, but some poorly lit roads", "Waterlogging in heavy rain"]],
    ["Sarjapur Road", "Bengaluru", 12.9080, 77.6880, 22000, 0, 2, O, ["Many new gated societies", "Isolated stretches further out", "No metro; heavy traffic"]],
    ["Electronic City", "Bengaluru", 12.8450, 77.6600, 15000, 2, 1, O, ["Next to the tech parks", "Yellow Line metro", "Sparse and dim outside the campuses at night"]],
    ["KR Puram", "Bengaluru", 13.0070, 77.6960, 15000, 2, 1, O, ["Affordable, Purple Line metro", "Very congested junction", "Mixed residential area"]],
    ["Hebbal", "Bengaluru", 13.0358, 77.5970, 22000, 0, 2, S, ["Close to Manyata Tech Park", "Gated apartments", "No metro yet"]],
    ["Nagawara / Thanisandra", "Bengaluru", 13.0450, 77.6250, 18000, 0, 2, O, ["Walkable to Manyata", "Some unlit roads late evening", "No metro yet"]],
    ["Kalyan Nagar / HRBR", "Bengaluru", 13.0280, 77.6400, 20000, 0, 2, S, ["Established residential layout", "Busy food streets", "Close to Manyata and Bagmane"]],
    ["CV Raman Nagar", "Bengaluru", 12.9850, 77.6630, 20000, 1, 2, S, ["Close to Bagmane Tech Park", "Established residential area", "Purple Line a short ride away"]],
    ["Jayanagar", "Bengaluru", 12.9250, 77.5938, 25000, 2, 3, S, ["Old, well-established family area", "Green Line metro", "Busy shopping streets"]],
    ["JP Nagar", "Bengaluru", 12.9063, 77.5857, 22000, 1, 3, S, ["Residential, family-oriented", "Green Line metro nearby", "Well-lit main roads"]],
    ["Malleshwaram", "Bengaluru", 13.0035, 77.5700, 24000, 2, 3, S, ["Old, well-established area", "Green Line metro", "Busy markets"]],
    ["Yelahanka", "Bengaluru", 13.1007, 77.5963, 16000, 0, 2, S, ["Calm, planned new town", "Lower rents", "Long commute to most hubs"]],
  ],
  Pune: [
    ["Kharadi", "Pune", 18.5515, 73.9440, 24000, 0, 3, S, ["Next to EON IT Park", "Gated societies", "Busy and well-lit main roads"]],
    ["Viman Nagar", "Pune", 18.5679, 73.9143, 25000, 0, 3, S, ["Lively, well-lit area", "Popular with young professionals", "Close to Kharadi"]],
    ["Hadapsar", "Pune", 18.5089, 73.9260, 17000, 0, 2, S, ["Next to Magarpatta", "Gated townships", "Good markets"]],
    ["Wagholi", "Pune", 18.5800, 73.9850, 12000, 0, 1, O, ["Affordable new societies", "Poor public transport", "Isolated stretches at night"]],
    ["Hinjewadi", "Pune", 18.5913, 73.7389, 18000, 0, 2, O, ["Next to the IT park", "Dim, empty roads outside phases at night", "Metro under construction"]],
    ["Wakad", "Pune", 18.5990, 73.7620, 19000, 0, 2, S, ["Gated societies near Hinjewadi", "Busy markets", "Good food and shopping"]],
    ["Baner", "Pune", 18.5590, 73.7868, 26000, 0, 3, S, ["Upscale, lively area", "Close to Hinjewadi and Baner offices", "Well-lit main roads"]],
    ["Kothrud", "Pune", 18.5074, 73.8077, 22000, 1, 3, S, ["Established family area", "Metro on Line 2", "Well-lit, busy streets"]],
  ],
  Hyderabad: [
    ["Gachibowli", "Hyderabad", 17.4401, 78.3489, 26000, 0, 3, S, ["IT corridor with gated communities", "Busy until late", "Well-patrolled tech zone"]],
    ["Madhapur", "Hyderabad", 17.4483, 78.3915, 28000, 2, 3, S, ["Lively, well-lit", "Blue Line metro", "Walkable to HITEC City"]],
    ["Kondapur", "Hyderabad", 17.4600, 78.3640, 22000, 0, 3, S, ["Gated apartments", "Close to HITEC City", "Good markets"]],
    ["Nanakramguda", "Hyderabad", 17.4170, 78.3480, 24000, 0, 3, S, ["Next to Financial District", "Gated high-rises", "Security at most campuses"]],
    ["Manikonda", "Hyderabad", 17.4050, 78.3860, 17000, 0, 2, O, ["Affordable, popular with IT staff", "Narrow, congested lanes", "Some dim roads at night"]],
    ["Kukatpally", "Hyderabad", 17.4948, 78.3996, 15000, 2, 2, S, ["Busy residential hub", "Red Line metro", "Markets open late"]],
    ["Miyapur", "Hyderabad", 17.4969, 78.3576, 13000, 2, 1, O, ["Affordable, metro terminus", "Busy junction, quieter inner roads", "Long ride to Financial District"]],
    ["Tolichowki", "Hyderabad", 17.3990, 78.4150, 14000, 0, 1, O, ["Affordable and central-west", "Crowded, congested roads", "No metro"]],
  ],
};

// Hand-refined routes where the general model is not good enough (people often ask about these).
const routeNotes = {
  "delhi-palam|delhi-dwarka": { minutes: { min: 30, max: 50 }, note: "Metro: Palam (Magenta Line) to Janakpuri West, change to the Blue Line for Dwarka, about 26 minutes between stations. By road (auto or bus) 25 to 40 minutes.", transport: { public_transit: { min: 1500, max: 2000 }, two_wheeler: { min: 1000, max: 1600 }, cab_auto: { min: 5000, max: 8000 } } },
  "delhi-dwarka|delhi-dwarka": { minutes: { min: 10, max: 20 }, note: "Living near the office: e-rickshaw, a short walk, or 1 to 3 metro stops on the Blue Line.", transport: { walk_cycle: { min: 0, max: 900 }, public_transit: { min: 600, max: 1200 }, two_wheeler: { min: 800, max: 1200 }, cab_auto: { min: 2500, max: 4000 } }, modes: ["walk_cycle", "public_transit", "two_wheeler", "cab_auto"] },
  "delhi-dwarka-mor|delhi-dwarka": { note: "Blue Line direct to the Dwarka sectors, no change needed." },
  "delhi-uttam-nagar|delhi-dwarka": { note: "Blue Line direct (Uttam Nagar East or West) to Dwarka." },
  "delhi-janakpuri|delhi-dwarka": { note: "Blue Line direct from Janakpuri West or East to Dwarka." },
  "delhi-mahavir-enclave|delhi-dwarka": { note: "Mostly by road: e-rickshaw or auto towards Dwarka Sector 1 and Palam." },
};
const DELHI_BUS = "Women travel free on DTC and cluster buses in Delhi with a Pink Saheli card.";
const WOMEN_COACH = "The first coach of every metro train is reserved for women.";

// ---------------------------------------------------------------------------------------------------------------
function km(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function commuteTo(place, hub, reg) {
  const roadKm = Math.max(0.8, km([place.lat, place.lng], [hub.lat, hub.lng]) * 1.3);
  const roadMin = (roadKm / reg.road) * 60 + 5;
  const hasMetro = place.metro > 0 && hub.metro > 0;
  const metroMin = hasMetro ? (roadKm / reg.metro) * 60 + 12 + (place.metro === 1 ? 8 : 0) + (hub.metro === 1 ? 8 : 0) + (roadKm > 10 ? 5 : 0) : Infinity;
  const busMin = roadMin * 1.35 + 10;
  const transitMin = Math.min(metroMin, busMin);
  const typical = Math.min(roadMin, transitMin);
  if (typical > 95) return null; // nobody commutes this far daily
  const modes = ["public_transit", "two_wheeler", "cab_auto"];
  if (roadKm <= 3) modes.unshift("walk_cycle");
  const tripFare = hasMetro ? reg.metroFare(roadKm) : Math.min(30, 10 + Math.round(roadKm));
  const transport = {
    public_transit: range(Math.max(300, WORK_TRIPS * tripFare), 0.85, 1.15, 100),
    two_wheeler: range(WORK_TRIPS * roadKm * 2.6 + 400, 0.85, 1.25, 100),
    cab_auto: range(WORK_TRIPS * (30 + 14 * roadKm), 0.85, 1.25, 100),
  };
  if (roadKm <= 3) transport.walk_cycle = { min: 0, max: 600 };
  const lo = typical * 0.8, hi = typical * 1.3;
  const note = hasMetro && metroMin <= roadMin * 1.4 ? `Metro is a practical option (about ${to5(metroMin)} min door to door).` : hasMetro ? "Metro exists but a road trip is usually quicker." : "No direct metro; bus, auto, cab or two-wheeler.";
  return { minutes: { min: to5(lo), max: to5(hi) }, modes, transport, note };
}

const outHubs = [], locations = [];
for (const [region, list] of Object.entries(hubs)) for (const [name, city, lat, lng, metro] of list) outHubs.push({ id: `${slug(city)}-${slug(name)}`, city, region, name, lat, lng, metro });

for (const [region, list] of Object.entries(places)) {
  const reg = regions[region];
  for (const [name, city, lat, lng, rent, metro, tier, rating, reasons] of list) {
    const id = `${slug(city)}-${slug(name)}`;
    const place = { lat, lng, metro };
    const commute = {};
    for (const hub of outHubs.filter((h) => h.region === region)) {
      const c = commuteTo(place, hub, reg);
      if (!c) continue;
      const refined = routeNotes[`${id}|${hub.id}`];
      if (refined) Object.assign(c, refined);
      if (city === "Delhi" && c.modes.includes("public_transit")) c.note = `${c.note} ${DELHI_BUS}`;
      if (region === "NCR" && metro > 0 && hub.metro > 0) c.note = `${c.note} ${WOMEN_COACH}`;
      commute[hub.id] = c;
    }
    // Location-wide transport = the median hub's costs (used only when a commute has no figures of its own).
    const first = Object.values(commute)[Math.floor(Object.keys(commute).length / 2)];
    const U = reg.util;
    const amenities = ["grocery", "pharmacy"];
    if (tier >= 2) amenities.push("hospital", "gym");
    if (tier >= 3) amenities.push("park", "market");
    if (metro === 2) amenities.push("metro");
    locations.push({
      id, city, region, name, lat, lng,
      dataStatus: "illustrative", lastUpdated: UPDATED, source: "Typical market ranges", confidence: "medium",
      rent: { sharing: range(rent, 0.45, 0.65), studio: range(rent, 0.65, 0.85), "1bhk": range(rent, 0.85, 1.2), "2bhk": range(rent, 1.3, 1.8) },
      depositMonths: region === "Bengaluru" ? 6 : 2,
      utilities: { sharing: range(U, 0.3, 0.5, 100), studio: range(U, 0.6, 0.85, 100), "1bhk": range(U, 0.85, 1.2, 100), "2bhk": range(U, 1.3, 1.8, 100) },
      groceries: range(reg.groc, 0.85, 1.2),
      transport: first?.transport ?? {}, commute, amenities, accommodationFeatures: [],
      climate: climates[reg.climate],
      safety: { rating, reasons },
      evidence: [],
    });
  }
}

writeFileSync(OUT, JSON.stringify({ meta: { disclaimer: "Rents and travel costs are typical ranges. Check the actual listing before you pay.", generatedOn: UPDATED }, hubs: outHubs, locations }, null, 1));
console.log(`wrote ${locations.length} locations, ${outHubs.length} hubs`);
