const Education = (() => {
  // [title, paragraphs]. Bundled text; review against current official guidance before release.
  const TOPICS = [
    ['When to seek medical advice', [
      'Get urgent medical help if you bleed very heavily and feel faint, dizzy or short of breath, have sudden or severe pelvic pain, or have pain or bleeding and could be pregnant.',
      'Heavy bleeding to get checked: needing a new pad or tampon every 1 to 2 hours, using two products at once, bleeding for more than 7 days, clots bigger than about 2.5 cm, or leaking through clothes or bedding.',
      'See a doctor about severe period pain, pain that disrupts daily life, bleeding between periods or after sex, or bleeding after menopause.',
      'Also see a doctor about a clear change in your usual pattern, cycles regularly shorter than 21 or longer than 35 days, or three missed periods. If pregnancy is possible, take a test.']],
    ['Menstrual cycle basics', [
      'A cycle runs from the first day of one period to the day before the next. Length differs between people and can change from month to month.',
      'Stress, illness, weight change, some medicines, breastfeeding and life stage can all affect it.']],
    ['Menstrual phases', [
      'Menstrual: the lining of the womb is shed as a period.',
      'Follicular: from the first day of the period until ovulation, while an egg matures.',
      'Ovulation: an ovary releases an egg. A calendar can only guess when this happens.',
      'Luteal: from ovulation to the next period. If there is no pregnancy, hormone levels fall and bleeding starts.']],
    ['Period symptoms', ['Cramps, back ache, bloating, tender breasts, tiredness and headaches are common. Gentle movement and warmth may ease cramps. Pain that stops you doing normal things is worth discussing with a doctor.']],
    ['PMS', ['Premenstrual syndrome means physical or mood changes in the days before a period. Tracking them for a few cycles helps a doctor see the pattern.',
      'If mood changes feel overwhelming, talk to a doctor. If you feel unable to keep yourself safe, get emergency help straight away.']],
    ['Menstrual hygiene', [
      'Change pads and tampons regularly, usually every 4 to 8 hours, and follow the instructions for cups. Wash reusable cloths well and dry them completely.',
      'Wash your hands before and after. Plain water is enough around the vulva; do not wash inside the vagina.',
      'Toxic shock syndrome is rare but serious. If you suddenly have a high temperature, rash, vomiting, diarrhoea or faintness, especially while using a tampon or cup, remove it and get emergency care.']],
    ['General wellness', ['Regular meals, activity you enjoy and time to rest support wellbeing. Iron-containing foods such as lentils, beans, leafy greens and meat help replace iron. Ask a doctor if you feel unusually tired.']],
    ['Sleep', ['Keeping regular sleep and wake times, a dark and comfortable room and less screen use before bed can help.']],
    ['Hydration', ['Drink through the day, and more in hot weather or when active. Pale yellow urine is a simple sign you are drinking enough. Follow your doctor’s advice if you have been told to limit fluids.']]
  ];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const render = () => el('div', {}, el('p', { textContent: 'General information, not a diagnosis. A doctor or other health professional can advise you about your own situation.' }),
    ...TOPICS.map(([title, text]) => el('details', { className: 'card' }, el('summary', { textContent: title }), ...text.map(t => el('p', { textContent: t })))),
    el('p', { textContent: 'Heavy bleeding signs are based on NHS guidance (nhs.uk, Heavy periods, reviewed September 2024).' }));
  return { render };
})();
