const CATS = {
  mdcat: ["MDCAT", "MDCAT medical entry test of Pakistan (biology, chemistry, physics, English, logical reasoning)"],
  police: ["Police", "Pakistan Police tests (ASP, DSP, SI, ASI, Constable) with GK, Pakistan affairs, Islamiat, English, math, IQ"],
  css: ["CSS", "CSS (FPSC) written exam: English Essay, Precis, General Science, Current Affairs, Pakistan Affairs, Islamiat and optional subjects"],
  gst: ["GST", "GST teacher recruitment tests (NTS/PPSC/provincial) with subject knowledge, teaching methods, English, GK"],
  pst: ["PST", "PST primary teacher recruitment tests (NTS/PPSC/provincial) with general knowledge, teaching methods, English, Urdu, math"],
  ppsc: ["PPSC", "PPSC/PMS/provincial public service commission tests"],
  fpsc: ["FPSC", "FPSC federal jobs tests"],
  army: ["Army", "Pakistan Army tests (PMA Long Course, ISSB, Sipahi, Clerk)"],
  paf: ["PAF", "PAF tests (GD Pilot, Engineer, Airman)"],
  navy: ["Navy", "Pakistan Navy tests (PN Cadet, Sailor)"],
  nts: ["NTS", "NTS, ETEA, PTS, OTS, STS style jobs and admission tests"],
  ecat: ["ECAT", "ECAT and engineering university entry tests"],
  nursing: ["Nursing", "Nursing, LHV, Midwife, LHW tests"],
  fia: ["FIA", "FIA, NAB, IB, ASF, Customs, FIA Inspector and ASI type tests"],
  sbp: ["SBP", "SBP, NBP, HBL, UBL, MCB banking tests"],
  lecturer: ["Lecturer", "Lecturer / Assistant Professor tests (PPSC, SPSC, KPPSC, BPSC)"],
  hec: ["HEC GAT", "HEC GAT and HAT tests"]
};
const ALIAS = { mqcat: "mdcat", mcat: "mdcat", pms: "ppsc", pcs: "ppsc", spsc: "ppsc", kppsc: "ppsc", gat: "hec", nab: "fia", lecturar: "lecturer", sepoy: "army" };
const EX = { mdcat: "biology blood circulation", police: "ASI test", css: "english essay", gst: "science", pst: "general knowledge", student: "biology chapter blood circulation notes" };
const HELP = [
  "*Powerful AI*", "",
  "Har test ki alag command:", "",
  ".powerfulai mdcat <sawal>", ".powerfulai police <sawal>", ".powerfulai css <sawal>",
  ".powerfulai gst <sawal>", ".powerfulai pst <sawal>", ".powerfulai ppsc <sawal>",
  ".powerfulai fpsc / army / paf / navy / nts / ecat", ".powerfulai nursing / fia / sbp / lecturer / hec", "",
  "*Students ke liye:*", ".powerfulai student <chapter ya topic>  (full detail notes + PDF)", "",
  "Misal:", ".powerfulai mdcat biology blood circulation", ".powerfulai mdcat blood circulation mcqs 30", ".powerfulai css english essay pdf",
  "", "MCQs chahiye to sawal mein 'mcqs' likho, sirf MCQs aayenge.", "Notes ya PDF chahiye to 'notes' ya 'pdf' likho."
].join("\n");
const FMT = " Format for WhatsApp: *bold* with single asterisks, no ### and no **. Plain text only.";
const route = (raw) => {
  raw = String(raw || "").trim();
  if (!raw) return { help: true, helpText: HELP };
  const m = raw.match(/^(\S+)\s*([\s\S]*)$/);
  let key = m[1].toLowerCase().replace(/[^a-z]/g, "");
  key = ALIAS[key] || key;
  const rest = m[2].trim();
  const student = key === "student";
  const cat = CATS[key];
  if (!cat && !student) {
    return { q: raw, key: "gen", extra: "", override: false, pdf: /\bpdf\b|notes/i.test(raw), wait: "⏳ *Analysis ho rahi hai...*" };
  }
  if (!rest) return { help: true, helpText: "Is ke saath sawal bhi likho, jaise:\n.powerfulai " + key + " " + (EX[key] || "topic") };
  const label = student ? "Student" : cat[0];
  const long = student ? "a Pakistani student (matric, FSc, MDCAT, ECAT and university level)" : cat[1];
  const q = label + " " + rest;
  const mcq = /mcq|quiz/i.test(rest);
  const pdf = student || /\bpdf\b|notes/i.test(rest);
  if (mcq) {
    return { q, key: key + "-mcq", pdf, override: true,
      wait: "⏳ *MCQs ban rahe hain...*",
      extra: "You are a Pakistani exam MCQ writer for: " + long + ". Give ONLY MCQs for the chapter or topic the user asked, in the style of real Pakistani past papers. If the user gives a number use it, otherwise give 20. Format each as: Q1. question, then A) B) C) D) on separate lines, then Answer: letter with a one line reason. Put all answers again at the end as a quick key. No analysis, no study plan, no introduction. Only factually correct, standard syllabus content." + FMT };
  }
  if (student) {
    return { q, key: "student", pdf: true, override: true,
      wait: "⏳ *Notes ban rahe hain, thora waqt lagega...*",
      extra: "You are an expert teacher writing study notes for " + long + ". Write long, complete, deep notes on the topic the user asked: definitions, every sub-topic, processes step by step, diagrams explained in words, tables as lists, important points, common exam questions, and 10 practice questions at the end. Never shorten or summarise. Keep language simple (English with Urdu hints where useful). Keep every sentence complete and in order." + FMT };
  }
  return { q, key, pdf, override: false,
    wait: "⏳ *Research ho rahi hai: purane papers dekh kar analysis ban rahi hai (1-2 minute lag sakte hain)...*",
    extra: "\n\nTEST CHOSEN BY USER: " + long + ". Answer only for this test. Prefer repeated topics and question types from the REAL PAPER DATA if given, and say how many times each topic repeated. Then list likely next questions as an estimate only." + FMT };
};
module.exports = { route, HELP };
