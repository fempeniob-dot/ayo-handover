/* ═══════════ Synthetic demonstration data ═══════════
   Every record below is invented for the prototype. No real patients. */
const DB_VERSION = 13;
const STORE_KEY = 'ayo-demo-db';
let DB;

const MEASURE_DEFS = {
  pain: { label: 'Pain', unit: '/10', better: 'down', friendly: 'Pain level' },
  kneeFlex: { label: 'Knee flexion', unit: '°', better: 'up', friendly: 'How far your knee bends' },
  tug: { label: 'Timed Up and Go', unit: 's', better: 'down', friendly: 'Time to stand, walk and sit' },
  berg: { label: 'Berg Balance Scale', unit: '/56', better: 'up', friendly: 'Balance score' },
  gait: { label: '10 m walk speed', unit: ' m/s', better: 'up', friendly: 'Walking speed' },
  ankleDF: { label: 'Ankle dorsiflexion', unit: '°', better: 'up', friendly: 'How far your ankle bends up' },
  sls: { label: 'Single-leg stance', unit: 's', better: 'up', friendly: 'Time standing on one leg' },
  shoulderFlex: { label: 'Shoulder flexion', unit: '°', better: 'up', friendly: 'How high you can lift your arm' },
  odi: { label: 'Oswestry Disability Index', unit: '%', better: 'down', friendly: 'Back pain impact' }
};

const HEP_LIBRARY = [
  { id: 'ex1', name: 'Heel slides', area: 'Knee', dose: '2 sets of 10', demo: 'heel', steps: ['Lie on your back with legs straight.', 'Slowly slide your heel toward your buttocks, bending the knee.', 'Hold 3 seconds, then slide back down.'] },
  { id: 'ex2', name: 'Quad sets', area: 'Knee', dose: '3 sets of 10, 5-second hold', demo: 'quad', steps: ['Sit or lie with your leg straight.', 'Tighten the muscle on top of your thigh, pressing the back of the knee down.', 'Hold 5 seconds, relax.'] },
  { id: 'ex3', name: 'Sit-to-stand', area: 'Legs & balance', dose: '2 sets of 8', demo: 'sts', steps: ['Sit near the front of a firm chair, feet flat.', 'Lean forward, “nose over toes,” and push up to stand.', 'Stand tall, then sit down slowly with control.'] },
  { id: 'ex4', name: 'Straight leg raise', area: 'Knee', dose: '2 sets of 10', demo: 'slr', steps: ['Lie on your back, other knee bent.', 'Tighten your thigh and lift the straight leg to the height of the other knee.', 'Lower slowly.'] },
  { id: 'ex5', name: 'Mini squats', area: 'Legs', dose: '2 sets of 10', demo: 'squat', steps: ['Stand holding a counter for support.', 'Bend your knees slightly as if sitting back.', 'Return to standing. Keep knees behind toes.'] },
  { id: 'ex6', name: 'Marching in place', area: 'Balance', dose: '3 rounds of 30 seconds', demo: 'march', steps: ['Stand near a counter.', 'Lift one knee, then the other, at a steady pace.', 'Keep your trunk upright.'] },
  { id: 'ex7', name: 'Tandem stance', area: 'Balance', dose: '3 holds of 20 seconds', demo: 'tandem', steps: ['Stand at a counter.', 'Place one foot directly in front of the other, heel to toe.', 'Hold, then switch feet.'] },
  { id: 'ex8', name: 'Bridging', area: 'Hips & back', dose: '2 sets of 10', demo: 'bridge', steps: ['Lie on your back, knees bent, feet flat.', 'Squeeze your buttocks and lift your hips.', 'Hold 3 seconds, lower slowly.'] },
  { id: 'ex9', name: 'Pelvic tilts', area: 'Back', dose: '2 sets of 10', demo: 'ptilt', steps: ['Lie on your back, knees bent.', 'Flatten your lower back against the floor by tightening your stomach.', 'Hold 5 seconds, relax.'] },
  { id: 'ex10', name: 'Wall slides', area: 'Shoulder', dose: '2 sets of 10', demo: 'reach', steps: ['Face a wall with your hands on it at shoulder height.', 'Slide your hands up the wall as far as comfortable.', 'Slide back down slowly.'] },
  { id: 'ex11', name: 'Pendulum swings', area: 'Shoulder', dose: '1 minute each direction', demo: 'pend', steps: ['Lean on a table with your good arm.', 'Let the other arm hang and swing it gently in small circles.', 'Keep the shoulder relaxed.'] },
  { id: 'ex12', name: 'Ankle pumps', area: 'Ankle', dose: '3 sets of 15', demo: 'ankle', steps: ['Sit or lie with legs straight.', 'Point your toes away, then pull them toward you.', 'Move slowly through the full range.'] },
  { id: 'ex13', name: 'Seated knee extension', area: 'Knee', dose: '2 sets of 10', demo: 'kext', steps: ['Sit tall in a firm chair, feet flat.', 'Slowly straighten one knee until the leg is level.', 'Hold 3 seconds, then lower slowly. Switch legs.'] },
  { id: 'ex14', name: 'Heel raises', area: 'Ankle & balance', dose: '2 sets of 10', demo: 'heelr', steps: ['Stand holding a counter with both hands.', 'Rise up onto your toes, lifting your heels.', 'Hold 2 seconds, then lower slowly.'] },
  { id: 'ex15', name: 'Seated marching', area: 'Hips', dose: '3 rounds of 30 seconds', demo: 'smarch', steps: ['Sit tall near the front of a firm chair.', 'Lift one knee up, then lower it. Switch legs.', 'Keep a steady rhythm and breathe normally.'] },
  { id: 'ex16', name: 'Wall push-ups', area: 'Arms & chest', dose: '2 sets of 8', demo: 'wpu', steps: ['Stand an arm’s length from a wall, hands on it at shoulder height.', 'Bend your elbows and lean your body toward the wall.', 'Push back to the start. Keep your body straight.'] }
];

function seed() {
  const U = [
    { id: 'u_pat1', role: 'patient', name: 'Ramon Cabahug', email: 'ramon@demo.ayo', patientId: 'p1' },
    { id: 'u_doc1', role: 'physician', name: 'Dr. Paolo Ybañez', title: 'Orthopedic Surgeon', email: 'pybanez@demo.ayo', prc: 'Verified' },
    { id: 'u_doc2', role: 'physician', name: 'Dr. Celine Go', title: 'Neurologist', email: 'cgo@demo.ayo', prc: 'Verified' },
    { id: 'u_pt1', role: 'provider', name: 'Kyla Rosales, PTRP', title: 'Physical Therapist', email: 'krosales@demo.ayo', prc: 'Verified', areas: ['Talamban', 'Banilad', 'Mabolo', 'Lahug'], specialties: ['Orthopedic', 'Post-operative', 'Neurologic'], plan: 'AYO Professional', fee: 1200, packages: [{ visits: 6, price: 6600 }], base: 'Lahug', clinicId: 'c1' },
    { id: 'u_pt2', role: 'provider', name: 'Jun Alcoseba, PTRP', title: 'Physical Therapist', email: 'jalcoseba@demo.ayo', prc: 'Verified', areas: ['Guadalupe', 'Banilad'], specialties: ['Sports', 'Orthopedic'], plan: 'AYO Professional', fee: 1000, packages: [{ visits: 8, price: 7600 }], base: 'Guadalupe' },
    { id: 'u_adm1', role: 'admin', name: 'Mika Sanchez', title: 'Network coordinator', email: 'admin@demo.ayo' },
    { id: 'u_pat2', role: 'patient', name: 'Lourdes Abellana', email: 'lourdes@demo.ayo', patientId: 'p2' },
    { id: 'u_fam1', role: 'patient', caregiver: true, patientId: 'p1', name: 'Joy Cabahug', title: 'Family member', relation: 'Daughter', location: 'Dubai, UAE', email: 'joy@demo.ayo' },
    { id: 'u_cl1', role: 'clinic', name: 'Grace Yap', title: 'Front desk, Talamban Rehab Center', email: 'frontdesk@demo.ayo', clinicId: 'c1' }
  ];
  /* Therapists applying to join the network. License details are placeholders, not real PRC records. */
  const applications = [
    { id: 'ap1', name: 'Andrea Tumulak, OTRP', title: 'Occupational Therapist', email: 'atumulak@demo.ayo', phone: '0917 555 0121', areas: ['Mabolo', 'Lahug', 'Capitol Site'], specialties: ['Neurologic', 'Geriatric'], years: 6, setting: 'Home visits and clinic', status: 'Pending review', at: dAt(-2, 13), docs: ['PRC ID (front and back)', 'Board certificate'], notes: [] },
    { id: 'ap2', name: 'Rafael Borromeo, PTRP', title: 'Physical Therapist', email: 'rborromeo@demo.ayo', phone: '0928 555 0188', areas: ['Guadalupe', 'Labangon', 'Pardo'], specialties: ['Orthopedic', 'Geriatric'], years: 3, setting: 'Home visits', status: 'Pending review', at: dAt(-1, 9), docs: ['PRC ID (front and back)'], notes: [] },
    { id: 'ap3', name: 'Liza Quijano, PTRP', title: 'Physical Therapist', email: 'lquijano@demo.ayo', phone: '0995 555 0102', areas: ['Talamban'], specialties: ['Pediatric'], years: 9, setting: 'Home visits', status: 'More information needed', at: dAt(-6, 16), docs: ['PRC ID (front only)'], notes: [{ by: 'u_adm1', at: dAt(-5, 10), text: 'Back of the PRC ID is missing and the expiry date cannot be read. Asked for a clearer photo.' }] }
  ];
  const pt = (id, name, dob, sex, brgy, phone, extra) => Object.assign({ id, name, dob, sex, phone, address: { line: '', brgy, city: 'Cebu City' }, demo: true, createdAt: dAt(-30) }, extra);
  const patients = [
    pt('p1', 'Ramon Cabahug', '1967-03-14', 'Male', 'Talamban', '0917 555 0141', {
      address: { line: 'Blk 4 Lot 12, Mahogany St.', brgy: 'Talamban', city: 'Cebu City' },
      emergency: { name: 'Elena Cabahug', relation: 'Spouse', phone: '0918 555 0199' },
      history: 'Osteoarthritis of the left knee for 6 years. Hypertension, controlled.', meds: 'Amlodipine 5 mg once daily; celecoxib as needed', allergies: 'None known',
      goals: 'Walk to church and the market without a cane. Climb the stairs at home safely.',
      consent: { privacy: true, share: true, at: dAt(-24, 10) }
    }),
    pt('p2', 'Lourdes Abellana', '1955-08-02', 'Female', 'Mabolo', '0927 555 0192', {
      address: { line: '18 Pope John Paul II Ave. area', brgy: 'Mabolo', city: 'Cebu City' },
      emergency: { name: 'Mark Abellana', relation: 'Son', phone: '0917 555 0110' },
      history: 'Ischemic stroke 8 weeks ago. Type 2 diabetes. Hypertension.', meds: 'Clopidogrel, metformin, losartan', allergies: 'Penicillin',
      goals: 'Walk inside the house without help. Cook simple meals again.', consent: { privacy: true, share: true, at: dAt(-45, 9) }
    }),
    pt('p3', 'Jessa Villamor', '1991-11-23', 'Female', 'Lahug', '0995 555 0133', {
      emergency: { name: 'Rico Villamor', relation: 'Brother', phone: '0995 555 0134' },
      history: 'Low back pain for 4 months; desk work, 9+ hours daily.', meds: 'Paracetamol as needed', allergies: 'None known',
      goals: 'Sit through a full workday without pain.', consent: { privacy: true, share: true, at: dAt(-1, 14) }
    }),
    pt('p4', 'Teodoro Lim', '1945-01-30', 'Male', 'Banilad', '0918 555 0177', {
      emergency: { name: 'Grace Lim-Tan', relation: 'Daughter', phone: '0917 555 0178' },
      history: 'Recent hospitalization for pneumonia. Two falls at home in the past 3 months.', meds: 'To be confirmed', allergies: 'None known',
      goals: 'Move around the house safely.', consent: { privacy: true, share: true, at: dAt(-5, 11) }
    }),
    pt('p5', 'Marites Dela Cruz', '1959-06-11', 'Female', 'Guadalupe', '0919 555 0155', {
      emergency: { name: 'Jojo Dela Cruz', relation: 'Husband', phone: '0919 555 0156' },
      history: 'Right shoulder stiffness for 5 months. Type 2 diabetes.', meds: 'Metformin', allergies: 'None known',
      goals: 'Comb my hair and hang laundry without pain.', consent: { privacy: true, share: true, at: dAt(-3, 9) }
    }),
    pt('p6', 'Carlo Mendoza', '1980-09-05', 'Male', 'Banilad', '0917 555 0166', {
      emergency: { name: 'Bea Mendoza', relation: 'Spouse', phone: '0917 555 0167' },
      history: 'Right ankle fracture, open reduction and internal fixation.', meds: 'None', allergies: 'None known',
      goals: 'Return to weekend basketball.', consent: { privacy: true, share: true, at: dAt(-75, 9) }
    }),
    pt('p7', 'Nenita Pacaña', '1972-04-19', 'Female', 'Talamban', '0928 555 0144', {
      emergency: { name: 'Leo Pacaña', relation: 'Spouse', phone: '0928 555 0145' },
      history: 'Left hip pain, worse with stairs, for 3 months.', meds: 'None', allergies: 'Sulfa drugs',
      goals: 'Walk without limping.', consent: { privacy: true, share: true, at: dAt(-2, 15) }
    }),
    pt('p8', 'Benito Sarmiento', '1962-12-08', 'Male', 'Guadalupe', '0926 555 0173', {
      emergency: { name: 'Analyn Sarmiento', relation: 'Daughter', phone: '0926 555 0174' },
      history: 'Right wrist fracture, cast removed last week.', meds: 'None', allergies: 'None known',
      goals: 'Use my hand for carpentry work again.', consent: { privacy: true, share: true, at: dAt(-1, 8) }
    })
  ];
  const R = (id, patientId, physicianId, status, created, o) => Object.assign({ source: 'Physician referral', id, patientId, physicianId, status, createdAt: created, updatedAt: created, providerId: null, services: ['Home physical therapy'], docs: [] }, o);
  const referrals = [
    R('r1', 'p1', 'u_doc1', 'In Progress', dAt(-24, 10), { providerId: 'u_pt1', updatedAt: dAt(-7, 16),
      reason: 'Post-operative rehabilitation after left total knee replacement', diagnosis: 'Status post left total knee arthroplasty', history: 'Left knee osteoarthritis (6 years). Hypertension, controlled.',
      precautions: 'Avoid kneeling and deep squatting for 6 weeks. Weight bearing as tolerated with a cane.', limitations: 'Needs a cane outdoors. Difficulty with stairs. Morning stiffness.',
      objectives: 'Knee flexion of at least 120°, independent walking without a cane, safe stair climbing.', arrangement: 'Home visits, twice a week, mornings preferred', urgency: 'Routine' }),
    R('r2', 'p2', 'u_doc2', 'In Progress', dAt(-45, 9), { providerId: 'u_pt1', updatedAt: dAt(-1, 17),
      reason: 'Stroke rehabilitation, right-sided weakness', diagnosis: 'Ischemic stroke, left middle cerebral artery territory', history: 'Type 2 diabetes. Hypertension.',
      precautions: 'Fall risk. Monitor blood pressure before exercise; hold if above 180/100.', limitations: 'Walks with a quad cane and standby help. Weak right grip.',
      objectives: 'Safe indoor walking, improved balance, independence in light kitchen tasks.', arrangement: 'Home visits, three times a week', urgency: 'Priority', services: ['Home physical therapy', 'Occupational therapy consult'] }),
    R('r3', 'p3', 'u_doc1', 'New', dAt(-1, 14), { source: 'Patient self-referral via AYO',
      reason: 'Chronic mechanical low back pain', diagnosis: 'Mechanical low back pain, 4 months', history: 'No red flags reported. Sedentary work.',
      precautions: 'None documented', limitations: 'Pain after 1 hour of sitting. Difficulty bending to lift.', objectives: 'Reduce pain, improve sitting tolerance, ergonomic and core program.',
      arrangement: 'Home or clinic, evenings', urgency: 'Routine', docs: [{ id: 'd3', name: 'Lumbar MRI report.pdf', size: '412 KB', by: 'u_doc1', at: dAt(-1, 14), vis: 'clinical' }] }),
    R('r4', 'p4', 'u_doc1', 'Awaiting Information', dAt(-5, 11), { source: 'Family request via AYO', updatedAt: dAt(-4, 9),
      reason: 'Falls prevention and reconditioning after hospitalization', diagnosis: 'Generalized deconditioning; recurrent falls', history: 'Community-acquired pneumonia, discharged 2 weeks ago.',
      precautions: 'Fall risk. Check oxygen saturation during exercise.', limitations: 'Walks short distances only. Needs help getting up from bed.', objectives: 'Reduce fall risk, improve endurance and transfers.', arrangement: 'Home visits', urgency: 'Priority' }),
    R('r5', 'p5', 'u_doc1', 'Verified', dAt(-3, 9), { updatedAt: dAt(-2, 15),
      reason: 'Right shoulder stiffness, limited overhead reach', diagnosis: 'Adhesive capsulitis, right shoulder', history: 'Type 2 diabetes.',
      precautions: 'Gentle mobilization only; avoid forceful end-range stretching.', limitations: 'Cannot reach overhead or behind the back.', objectives: 'Restore shoulder range of motion and function for daily tasks.', arrangement: 'Home visits, twice a week', urgency: 'Routine' }),
    R('r6', 'p6', 'u_doc1', 'Completed', dAt(-75, 9), { providerId: 'u_pt2', updatedAt: dAt(-12, 16),
      reason: 'Rehabilitation after right ankle fixation', diagnosis: 'Right bimalleolar ankle fracture, post ORIF', history: 'Healthy, active.', precautions: 'Progress weight bearing per surgeon.', limitations: 'Limping, reduced ankle motion.', objectives: 'Full weight bearing, return to sport.', arrangement: 'Home visits', urgency: 'Routine' }),
    R('r7', 'p7', 'u_doc1', 'Under Review', dAt(-2, 15), { source: 'Patient self-referral via AYO', updatedAt: dAt(-1, 10),
      reason: 'Left hip pain with altered gait', diagnosis: 'Left hip pain, under evaluation', history: 'No trauma. X-ray pending.', precautions: 'None documented', limitations: 'Limps after 15 minutes of walking.', objectives: 'Pain relief and gait retraining.', arrangement: 'Clinic or home', urgency: 'Routine' }),
    R('r8', 'p8', null, 'New', dAt(-1, 8), { source: 'Patient request with referral letter', doctorName: 'Dr. Herminio Tan (not yet on AYO)',
      reason: 'Hand therapy after right wrist fracture', diagnosis: 'As stated in the uploaded referral letter', history: 'Reported by patient: cast removed last week.',
      precautions: 'Not yet documented', limitations: 'Reported by patient: weak grip, stiff wrist.', objectives: 'Reported by patient: return to carpentry work.', arrangement: 'Home visits, afternoons', urgency: 'Routine', services: ['Occupational therapy consult'],
      docs: [{ id: 'd8', name: 'Referral letter, Dr. Tan.jpg', size: '880 KB', by: null, at: dAt(-1, 8), vis: 'shared' }] })
  ];
  const ap = (id, patientId, providerId, start, status, title, extra) => Object.assign({ id, patientId, providerId, start, duration: 60, status, title, demo: true }, extra);
  const appointments = [
    ap('a1', 'p1', 'u_pt1', dAt(-21, 9), 'completed', 'Initial assessment'),
    ap('a2', 'p1', 'u_pt1', dAt(-17, 9), 'completed', 'Treatment session 1'),
    ap('a3', 'p1', 'u_pt1', dAt(-14, 9), 'completed', 'Treatment session 2'),
    ap('a4', 'p1', 'u_pt1', dAt(-10, 9), 'completed', 'Treatment session 3'),
    ap('a5', 'p1', 'u_pt1', dAt(-7, 9), 'completed', 'Treatment session 4'),
    ap('a6', 'p1', 'u_pt1', dAt(-3, 9), 'no-show', 'Treatment session 5', { note: 'Patient unwell; rescheduled' }),
    ap('a7', 'p1', 'u_pt1', dAt(0, 15, 30), 'confirmed', 'Treatment session 5'),
    ap('a8', 'p1', 'u_pt1', dAt(3, 9), 'scheduled', 'Treatment session 6'),
    ap('a9', 'p1', 'u_pt1', dAt(7, 9), 'scheduled', 'Treatment session 7'),
    ap('b1', 'p2', 'u_pt1', dAt(-42, 10, 30), 'completed', 'Initial assessment'),
    ap('b2', 'p2', 'u_pt1', dAt(-28, 10, 30), 'completed', 'Treatment session'),
    ap('b3', 'p2', 'u_pt1', dAt(-14, 10, 30), 'completed', 'Treatment session'),
    ap('b4', 'p2', 'u_pt1', dAt(-1, 10, 30), 'completed', 'Treatment session'),
    ap('b5', 'p2', 'u_pt1', dAt(0, 10, 30), 'confirmed', 'Treatment session'),
    ap('b6', 'p2', 'u_pt1', dAt(2, 10, 30), 'confirmed', 'Treatment session'),
    ap('b7', 'p2', 'u_pt1', dAt(4, 10, 30), 'scheduled', 'Treatment session'),
    ap('c1', 'p6', 'u_pt2', dAt(-60, 14), 'completed', 'Initial assessment'),
    ap('c2', 'p6', 'u_pt2', dAt(-12, 14), 'completed', 'Discharge session')
  ];
  const N = (id, patientId, type, at, authorId, sessionNo, measures, soap, extra) => Object.assign({ id, patientId, type, status: 'signed', authorId, createdAt: at, signedAt: at, sessionNo, measures, amendments: [], demo: true }, soap, extra);
  const notes = [
    N('n1', 'p1', 'assessment', dAt(-21, 10), 'u_pt1', 0, { pain: 7, kneeFlex: 75, tug: 18.4 }, {
      S: 'Patient reports constant ache at the left knee, worse in the morning and after walking. Uses a cane outdoors. Sleeps poorly due to pain.',
      O: 'Incision healed, mild swelling. Left knee flexion 75°, extension lag 8°. Quadriceps strength 3/5. Timed Up and Go 18.4 s with cane.',
      A: 'Expected post-operative stiffness and quadriceps weakness limiting gait and stair use. Good rehabilitation potential.',
      P: 'Home visits twice weekly for 12 sessions. Range-of-motion and strengthening program, gait training, stair practice. Home exercise program issued.',
      interventions: 'Patellar mobilization, active-assisted knee flexion, quadriceps activation, gait training with cane.' }),
    N('n2', 'p1', 'session', dAt(-17, 10), 'u_pt1', 1, { pain: 6, kneeFlex: 84, tug: 16.9 }, { S: 'Less morning stiffness. Doing exercises twice a day.', O: 'Flexion 84°. Swelling reduced.', A: 'Progressing as expected.', P: 'Continue program; add stationary step practice.', interventions: 'Mobilization, strengthening, gait training.' }),
    N('n3', 'p1', 'session', dAt(-14, 10), 'u_pt1', 2, { pain: 5, kneeFlex: 92, tug: 15.2 }, { S: 'Walked to the corner store with cane.', O: 'Flexion 92°. Quadriceps 3+/5.', A: 'Improving range and strength.', P: 'Progress to mini squats.', interventions: 'Mobilization, closed-chain strengthening.' }),
    N('n4', 'p1', 'session', dAt(-10, 10), 'u_pt1', 3, { pain: 4, kneeFlex: 99, tug: 14.1 }, { S: 'Pain mostly after long walks.', O: 'Flexion 99°. Climbs 4 steps with rail.', A: 'Good progress toward goals.', P: 'Begin cane weaning indoors.', interventions: 'Stair training, balance work.' }),
    N('n5', 'p1', 'session', dAt(-7, 10), 'u_pt1', 4, { pain: 3, kneeFlex: 104, tug: 13.0 }, { S: 'Walking indoors without the cane.', O: 'Flexion 104°. Quadriceps 4−/5. TUG 13.0 s without cane.', A: 'On track. Flexion goal 120° remains.', P: 'Continue twice weekly. Reassess at session 8.', interventions: 'Mobilization, strengthening, outdoor gait.' },
      { amendments: [{ at: dAt(-6, 8), by: 'u_pt1', reason: 'Corrected TUG condition', text: 'TUG measured without assistive device (previously not stated).' }] }),
    N('m1', 'p2', 'assessment', dAt(-42, 11), 'u_pt1', 0, { pain: 3, berg: 28, gait: 0.42 }, { S: 'Daughter-in-law assists with bathing. Fears falling.', O: 'Right hemiparesis. Berg 28/56. Gait speed 0.42 m/s with quad cane and standby assist.', A: 'High fall risk; good motivation and family support.', P: 'Three times weekly. Balance, gait, functional strengthening; caregiver training.', interventions: 'Sit-to-stand practice, weight shifting, gait training.' }),
    N('m2', 'p2', 'session', dAt(-28, 11), 'u_pt1', 4, { pain: 2, berg: 33, gait: 0.51 }, { S: 'Walking to the dining table with cane.', O: 'Berg 33/56. Gait 0.51 m/s.', A: 'Improving balance.', P: 'Add tandem stance.', interventions: 'Balance, gait.' }),
    N('m3', 'p2', 'session', dAt(-14, 11), 'u_pt1', 8, { pain: 2, berg: 38, gait: 0.6 }, { S: 'No falls since last visit.', O: 'Berg 38/56. Gait 0.60 m/s.', A: 'Fall risk decreasing.', P: 'Progress endurance.', interventions: 'Balance, gait, endurance.' }),
    { id: 'm4', patientId: 'p2', type: 'session', status: 'draft', authorId: 'u_pt1', createdAt: dAt(-1, 11, 40), signedAt: null, sessionNo: 12, measures: { pain: 1, berg: 41, gait: null }, S: 'Cooked rice with supervision this week.', O: 'Berg 41/56.', A: '', P: '', interventions: 'Kitchen task practice, balance.', amendments: [], demo: true },
    N('k1', 'p6', 'assessment', dAt(-60, 15), 'u_pt2', 0, { pain: 6, ankleDF: 2, sls: 3 }, { S: 'Pain with weight bearing.', O: 'Dorsiflexion 2°. Single-leg stance 3 s.', A: 'Post-immobilization stiffness.', P: 'Twice weekly for 8 weeks.', interventions: 'Mobilization, strengthening.' }),
    N('k2', 'p6', 'discharge', dAt(-12, 15), 'u_pt2', 16, { pain: 1, ankleDF: 14, sls: 22 }, { S: 'Jogging without pain.', O: 'Dorsiflexion 14°. Single-leg stance 22 s.', A: 'Goals met.', P: 'Discharged with maintenance program.', interventions: 'Agility, plyometrics.' })
  ];
  const plans = {
    p1: { frequency: 'Twice a week', total: 12, start: dAt(-21), measures: ['pain', 'kneeFlex', 'tug'], targets: { pain: 2, kneeFlex: 120, tug: 12 },
      goals: [{ id: 'g1', text: 'Walk outdoors without a cane', status: 'In progress' }, { id: 'g2', text: 'Climb the 14 steps at home with one rail', status: 'In progress' }, { id: 'g3', text: 'Bend the knee to 120°', status: 'In progress' }],
      patientSummary: 'We’re working on bending and straightening your knee, building thigh strength, and walking safely without your cane.' },
    p2: { frequency: 'Three times a week', total: 24, start: dAt(-42), measures: ['berg', 'gait', 'pain'], targets: { berg: 45, gait: 0.8, pain: 1 },
      goals: [{ id: 'g4', text: 'Walk inside the house without standby help', status: 'In progress' }, { id: 'g5', text: 'Prepare a simple meal safely', status: 'In progress' }],
      patientSummary: 'We’re improving your balance and walking so you can move around the house safely.' },
    p6: { frequency: 'Twice a week', total: 16, start: dAt(-60), measures: ['ankleDF', 'sls', 'pain'], targets: { ankleDF: 15, sls: 20, pain: 1 },
      goals: [{ id: 'g6', text: 'Return to basketball', status: 'Met' }], patientSummary: 'Completed.' }
  };
  const hep = [
    { id: 'h1', patientId: 'p1', exId: 'ex1', dose: '2 sets of 10, twice a day', by: 'u_pt1', at: dAt(-21) },
    { id: 'h2', patientId: 'p1', exId: 'ex2', dose: '3 sets of 10', by: 'u_pt1', at: dAt(-21) },
    { id: 'h3', patientId: 'p1', exId: 'ex3', dose: '2 sets of 8', by: 'u_pt1', at: dAt(-14) },
    { id: 'h4', patientId: 'p1', exId: 'ex5', dose: '2 sets of 10', by: 'u_pt1', at: dAt(-10) },
    { id: 'h5', patientId: 'p2', exId: 'ex3', dose: '2 sets of 5 with supervision', by: 'u_pt1', at: dAt(-40) },
    { id: 'h6', patientId: 'p2', exId: 'ex7', dose: '3 holds of 20 s at the counter', by: 'u_pt1', at: dAt(-28) },
    { id: 'h7', patientId: 'p2', exId: 'ex6', dose: '3 rounds of 30 s', by: 'u_pt1', at: dAt(-28) },
    { id: 'h8', patientId: 'p1', exId: 'ex13', dose: '2 sets of 10 each leg', by: 'u_pt1', at: dAt(-7) },
    { id: 'h9', patientId: 'p1', exId: 'ex14', dose: '2 sets of 10 at the counter', by: 'u_pt1', at: dAt(-7) },
    { id: 'h10', patientId: 'p1', exId: 'ex15', dose: '3 rounds of 30 seconds', by: 'u_pt1', at: dAt(-7) },
    { id: 'h11', patientId: 'p1', exId: 'ex16', dose: '2 sets of 8', by: 'u_pt1', at: dAt(-7) },
    { id: 'h12', patientId: 'p2', exId: 'ex13', dose: '2 sets of 8 each leg', by: 'u_pt1', at: dAt(-14) },
    { id: 'h13', patientId: 'p2', exId: 'ex15', dose: '2 rounds of 30 seconds', by: 'u_pt1', at: dAt(-14) },
    { id: 'h14', patientId: 'p2', exId: 'ex14', dose: '2 sets of 8, both hands on the counter', by: 'u_pt1', at: dAt(-14) },
    { id: 'h15', patientId: 'p2', exId: 'ex16', dose: '2 sets of 6', by: 'u_pt1', at: dAt(-14) }
  ];
  const hepLog = [];
  const pattern = [[1, 1, 1, 1], [1, 1, 0, 1], [1, 1, 1, 1], [1, 0, 1, 0], [1, 1, 1, 1], [1, 1, 1, 0]];
  pattern.forEach((row, i) => { const day = dAt(-(6 - i), 8); row.forEach((v, j) => { if (v) hepLog.push({ patientId: 'p1', hepId: 'h' + (j + 1), day: dayKey(day) }); if (v) hepLog.push({ patientId: 'p1', hepId: 'h' + (j + 8), day: dayKey(day) }); }); });
  [['h5', 1], ['h6', 1], ['h7', 0], ['h12', 1], ['h13', 1], ['h14', 1], ['h15', 1]].forEach(([h]) => { for (let i = 1; i < 6; i++) if (i % 2) hepLog.push({ patientId: 'p2', hepId: h, day: dayKey(dAt(-i)) }); });

  const messages = [
    { id: uid('m'), patientId: 'p1', channel: 'care', from: 'u_pt1', text: 'Good morning, Sir Ramon. Reminder: session today at 3:30 PM. Please have your cane and walking shoes ready.', at: dAt(0, 8, 2) },
    { id: uid('m'), patientId: 'p1', channel: 'care', from: 'u_pat1', text: 'Noted, Ma’am Kyla. Can we practice the stairs today?', at: dAt(0, 8, 20) },
    { id: uid('m'), patientId: 'p1', channel: 'care', from: 'u_pt1', text: 'Yes, we’ll do the stairs at the end of the session.', at: dAt(0, 8, 31) },
    { id: uid('m'), patientId: 'p1', channel: 'clinical', from: 'u_pt1', text: 'Dr. Ybañez, flexion is at 104° at session 4 and he is walking indoors without the cane. No signs of infection. Plan to reassess at session 8.', at: dAt(-7, 17) },
    { id: uid('m'), patientId: 'p1', channel: 'clinical', from: 'u_doc1', text: 'Thanks, Kyla. Good progress. Okay to progress closed-chain work. I’ll see him at his 6-week follow-up.', at: dAt(-6, 9) },
    { id: uid('m'), patientId: 'p2', channel: 'care', from: 'u_pt1', text: 'Ma’am Lourdes, please check your blood pressure before tomorrow’s session.', at: dAt(-1, 18) }
  ];
  const comments = [
    { id: uid('c'), referralId: 'r4', by: 'u_doc1', text: 'Please upload the latest hospital discharge summary and current medication list before I verify.', at: dAt(-4, 9) },
    { id: uid('c'), referralId: 'r7', by: 'u_doc1', text: 'Reviewing. Waiting for the hip X-ray reading before verifying.', at: dAt(-1, 10) },
    { id: uid('c'), referralId: 'r1', by: 'u_doc1', text: 'Verified. Standard post-TKA protocol; no restrictions beyond those listed.', at: dAt(-23, 11) },
    { id: uid('c'), referralId: 'r1', by: 'u_pt1', text: 'Initial assessment done. Baseline flexion 75°, TUG 18.4 s. Plan: 12 visits.', at: dAt(-21, 12) }
  ];
  const documents = [
    { id: 'doc1', patientId: 'p1', name: 'Operative report, left TKA.pdf', size: '286 KB', by: 'u_doc1', at: dAt(-24, 10), vis: 'clinical' },
    { id: 'doc2', patientId: 'p1', name: 'PhilHealth member data record.jpg', size: '1.2 MB', by: 'u_pat1', at: dAt(-22, 19), vis: 'shared' },
    { id: 'doc3', patientId: 'p2', name: 'Hospital discharge summary.pdf', size: '540 KB', by: 'u_doc2', at: dAt(-45, 9), vis: 'clinical' }
  ];
  const reports = [
    { id: 'rep1', patientId: 'p1', title: 'Progress report, week 2', by: 'u_pt1', at: dAt(-7, 18), released: true, summary: 'Knee bend improved from 75° to 104°. Pain dropped from 7 to 3 out of 10. Walking indoors without a cane. Next focus: stairs and walking outdoors.' },
    { id: 'rep2', patientId: 'p6', title: 'Discharge summary', by: 'u_pt2', at: dAt(-12, 17), released: true, summary: 'All therapy goals met. Ankle motion and balance restored. Continue the maintenance program three times a week.' }
  ];
  const E = (patientId, type, at, text, vis, icon, tone) => ({ id: uid('e'), patientId, type, at, text, vis, icon, tone });
  const ALL = ['patient', 'physician', 'provider'], CLIN = ['physician', 'provider'];
  const events = [
    E('p1', 'referral', dAt(-24, 10), 'Referral sent by Dr. Paolo Ybañez', ALL, 'file-plus', 'red'),
    E('p1', 'verify', dAt(-23, 11), 'Referral verified', ALL, 'badge-check', 'green'),
    E('p1', 'assign', dAt(-22, 15), 'Kyla Rosales, PTRP assigned as therapist', ALL, 'user-plus', 'blue'),
    E('p1', 'assessment', dAt(-21, 10), 'Initial assessment completed', ALL, 'clipboard-check', 'green'),
    E('p1', 'session', dAt(-17, 10), 'Treatment session 1 completed', ALL, 'activity', ''),
    E('p1', 'session', dAt(-14, 10), 'Treatment session 2 completed', ALL, 'activity', ''),
    E('p1', 'session', dAt(-10, 10), 'Treatment session 3 completed', ALL, 'activity', ''),
    E('p1', 'session', dAt(-7, 10), 'Treatment session 4 completed', ALL, 'activity', ''),
    E('p1', 'report', dAt(-7, 18), 'Week 2 progress report shared with patient', ALL, 'file-text', 'blue'),
    E('p1', 'amend', dAt(-6, 8), 'Session 4 note amended (TUG condition clarified)', CLIN, 'pencil', 'amber'),
    E('p1', 'noshow', dAt(-3, 9), 'Session 5 missed, patient unwell', ALL, 'circle-x', 'amber'),
    E('p2', 'referral', dAt(-45, 9), 'Referral sent by Dr. Celine Go', ALL, 'file-plus', 'red'),
    E('p2', 'verify', dAt(-44, 9), 'Referral verified', ALL, 'badge-check', 'green'),
    E('p2', 'assign', dAt(-43, 14), 'Kyla Rosales, PTRP assigned', ALL, 'user-plus', 'blue'),
    E('p2', 'assessment', dAt(-42, 11), 'Initial assessment completed', ALL, 'clipboard-check', 'green'),
    E('p3', 'referral', dAt(-1, 14), 'Referral request received through AYO intake', ALL, 'file-plus', 'red'),
    E('p4', 'referral', dAt(-5, 11), 'Referral request received from family', ALL, 'file-plus', 'red'),
    E('p4', 'info', dAt(-4, 9), 'Additional information requested: discharge summary, medication list', ALL, 'circle-alert', 'amber'),
    E('p5', 'referral', dAt(-3, 9), 'Referral created and verified by Dr. Paolo Ybañez', ALL, 'file-plus', 'red'),
    E('p5', 'verify', dAt(-2, 15), 'Waiting for a therapist to accept', ALL, 'badge-check', 'green'),
    E('p6', 'referral', dAt(-75, 9), 'Referral created by Dr. Paolo Ybañez', ALL, 'file-plus', 'red'),
    E('p6', 'assign', dAt(-61, 9), 'Jun Alcoseba, PTRP assigned', ALL, 'user-plus', 'blue'),
    E('p6', 'discharge', dAt(-12, 16), 'Discharged, goals met', ALL, 'circle-check', 'green'),
    E('p7', 'referral', dAt(-2, 15), 'Referral request received through AYO intake', ALL, 'file-plus', 'red'),
    E('p7', 'review', dAt(-1, 10), 'Referral under review', ALL, 'eye', 'blue'),
    E('p8', 'referral', dAt(-1, 8), 'Referral request and letter received. AYO is finding a physician to verify it', ALL, 'file-plus', 'red')
  ];
  const notifications = [
    { id: uid('n'), userId: 'u_pat1', text: 'Your session today is at 3:30 PM with Kyla Rosales.', at: dAt(0, 7), read: false, go: { v: 'p_appts' } },
    { id: uid('n'), userId: 'u_pat1', text: 'Kyla shared your week 2 progress report.', at: dAt(-7, 18), read: false, go: { v: 'p_records' } },
    { id: uid('n'), userId: 'u_doc1', text: 'New referral to review: Jessa Villamor', at: dAt(-1, 14), read: false, go: { v: 'd_referral', id: 'r3' } },
    { id: uid('n'), userId: 'u_doc1', text: 'Kyla Rosales updated Ramon Cabahug’s progress', at: dAt(-7, 17), read: true, go: { v: 'd_referral', id: 'r1' } },
    { id: uid('n'), userId: 'u_pt1', text: 'New verified referral: Marites Dela Cruz (Guadalupe)', at: dAt(-2, 15), read: false, go: { v: 't_referrals' } },
    { id: uid('n'), userId: 'u_pt1', text: 'Session note for Lourdes Abellana is still a draft', at: dAt(-1, 18), read: false, go: { v: 't_patient', id: 'p2', tab: 'sessions' } },
    { id: uid('n'), userId: 'u_adm1', text: 'Referral request from Benito Sarmiento needs a verifying physician', at: dAt(-1, 8), read: false, go: { v: 'a_referrals', f: 'route' } },
    { id: uid('n'), userId: 'u_adm1', text: 'New therapist application: Rafael Borromeo, PTRP', at: dAt(-1, 9), read: false, go: { v: 'a_providers' } }
  ];
  const audit = [
    { id: uid('x'), at: dAt(-7, 10), userId: 'u_pt1', action: 'Signed session note', patientId: 'p1' },
    { id: uid('x'), at: dAt(-6, 9), userId: 'u_doc1', action: 'Viewed clinical records', patientId: 'p1' },
    { id: uid('x'), at: dAt(-1, 11), userId: 'u_pt1', action: 'Saved draft session note', patientId: 'p2' }
  ];

  /* ── Release 2 demo data: family, fees, payments, visit check-ins, daily check-ins, ratings, clinic, referral sources ── */
  const p1 = patients.find(p => p.id === 'p1');
  p1.careCircle = [
    { userId: 'u_fam1', name: 'Joy Cabahug', relation: 'Daughter', contact: '+971 50 555 0142', perms: { progress: true, visits: true, exercises: true, message: true, pay: true, vitals: true }, status: 'active', invitedAt: dAt(-20, 19), acceptedAt: dAt(-20, 21) },
    { userId: null, name: 'Elena Cabahug', relation: 'Spouse', contact: '0918 555 0199', perms: { progress: true, visits: true, exercises: true, message: false, pay: false }, status: 'invited', invitedAt: dAt(-1, 18), code: '482 913' }
  ];
  const CH = { p1: 'Physician', p2: 'Hospital or clinic', p3: 'Facebook', p4: 'Family or friend', p5: 'Physician', p6: 'Physician', p7: 'Google', p8: 'Facebook' };
  patients.forEach(p => { p.heardFrom = CH[p.id]; });
  referrals.forEach(r => { r.channel = CH[r.patientId] || 'Physician'; });
  appointments.filter(a => a.status === 'completed').forEach(a => { const s0 = new Date(a.start); a.trip = { state: 'done', startedAt: new Date(s0 - 25 * 60e3).toISOString(), eta: 20, arrivedAt: new Date(s0 - 3 * 60e3).toISOString(), checkOutAt: new Date(+s0 + 58 * 60e3).toISOString() }; });
  const pay = (id, pid, payer, prov, appts, method, at) => ({ id, patientId: pid, payerId: payer, providerId: prov, items: appts.map(aid => ({ apptId: aid, label: appointments.find(a => a.id === aid).title, amount: prov === 'u_pt1' ? 1200 : 1000 })), method, status: 'paid', receiptNo: 'AYO-DEMO-' + id.slice(3).padStart(5, '0'), at, demo: true });
  const payments = [
    pay('pay101', 'p1', 'u_fam1', 'u_pt1', ['a1', 'a2'], 'GCash', dAt(-16, 20)),
    pay('pay102', 'p1', 'u_pat1', 'u_pt1', ['a3'], 'Maya', dAt(-13, 18)),
    pay('pay103', 'p1', 'u_fam1', 'u_pt1', ['a4'], 'Card', dAt(-9, 21)),
    pay('pay104', 'p6', null, 'u_pt2', ['c1', 'c2'], 'GCash', dAt(-12, 17))
  ];
  payments.forEach(p => { p.total = p.items.reduce((s, i) => s + i.amount, 0); });
  const packages = [{ id: 'pk1', patientId: 'p2', providerId: 'u_pt1', visits: 6, used: 3, price: 6600, at: dAt(-30, 10), paymentId: 'pay105' }];
  payments.push({ id: 'pay105', patientId: 'p2', payerId: null, providerId: 'u_pt1', items: [{ packageId: 'pk1', label: '6-visit package', amount: 6600 }], total: 6600, method: 'GCash', status: 'paid', receiptNo: 'AYO-DEMO-00105', at: dAt(-30, 10), demo: true });
  ['b2', 'b3', 'b4'].forEach(id => { appointments.find(a => a.id === id).packageId = 'pk1'; });
  const checkins = [];
  [[9, 5, 'same'], [8, 5, 'same'], [7, 4, 'better'], [6, 4, 'same'], [5, 4, 'same'], [4, 3, 'better'], [3, 3, 'same'], [2, 3, 'same'], [1, 3, 'same']].forEach(([d, pain, trend]) => checkins.push({ id: uid('ck'), patientId: 'p1', day: dayKey(dAt(-d)), pain, trend, by: d % 3 ? 'u_pat1' : 'u_fam1', at: dAt(-d, 8, 10), demo: true }));
  [[6, 2, 'same'], [5, 2, 'same'], [4, 2, 'same'], [3, 3, 'worse'], [2, 4, 'worse'], [1, 5, 'worse']].forEach(([d, pain, trend]) => checkins.push({ id: uid('ck'), patientId: 'p2', day: dayKey(dAt(-d)), pain, trend, by: null, at: dAt(-d, 9), note: d === 1 ? 'Right shoulder aches after cooking.' : '', demo: true }));
  /* Demo watch readings for Ramon (consumer smartwatch, not clinical measurements) */
  const watchDays = [];
  for (let d = 13; d >= 1; d--) { const k = 13 - d; watchDays.push({ id: uid('vt'), patientId: 'p1', day: dayKey(dAt(-d)), at: dAt(-d, 12), restingHr: 74 - Math.round(k * 0.4) + (d % 3), avgHr: 84 - Math.round(k * 0.3) + (d % 2), maxHr: 112 + (d % 4) * 3, spo2Avg: 96 + (d % 2), spo2Min: d === 2 ? 91 : 94 + (d % 2), bpCount: 2, bpSysAvg: 128 + (d % 4) * 2, bpDiaAvg: 79 + (d % 3), bpSysMax: 134 + (d % 4) * 2, bpDiaMax: 83 + (d % 3), steps: 1300 + k * 170 + (d % 3) * 140, rrAvg: 15 + (d % 3), rrMin: 12 + (d % 2), rrMax: 19 + (d % 3), source: 'demo', device: 'Huawei Watch (demo)', demo: true }); }
  const devices = [{ id: 'dv1', patientId: 'p1', kind: 'huawei', name: 'Huawei Watch (demo)', connectedAt: dAt(-14, 10), lastSync: dAt(-1, 21), share: true, demo: true }];
  const ratings = [
    { id: 'rt1', apptId: 'a2', patientId: 'p1', providerId: 'u_pt1', by: 'u_pat1', score: 5, comment: 'Very patient and explains everything clearly.', at: dAt(-17, 13) },
    { id: 'rt2', apptId: 'a3', patientId: 'p1', providerId: 'u_pt1', by: 'u_fam1', score: 5, comment: '', at: dAt(-14, 14) },
    { id: 'rt3', apptId: 'a4', patientId: 'p1', providerId: 'u_pt1', by: 'u_pat1', score: 4, comment: 'Good session. Would like a reminder text the night before.', at: dAt(-10, 15) },
    { id: 'rt4', apptId: 'b3', patientId: 'p2', providerId: 'u_pt1', by: null, score: 5, comment: 'Mama is walking better already.', at: dAt(-14, 16) },
    { id: 'rt5', apptId: 'c1', patientId: 'p6', providerId: 'u_pt2', by: null, score: 2, comment: 'Arrived 40 minutes late without a message.', at: dAt(-59, 18), followUp: { status: 'open' } },
    { id: 'rt6', apptId: 'c2', patientId: 'p6', providerId: 'u_pt2', by: null, score: 4, comment: '', at: dAt(-12, 18) }
  ];
  const clinics = [{ id: 'c1', name: 'Talamban Rehab Center', brgy: 'Talamban', members: [{ userId: 'u_pt1', role: 'Therapist' }, { userId: 'u_cl1', role: 'Front desk' }], invites: [{ email: 'rmagno@demo.ayo', role: 'Therapist', at: dAt(-2, 10) }] }];
  return seedVitals({ v: DB_VERSION, watchDays, devices, payments, packages, checkins, ratings, clinics, refTemplates: [], outbox: [], seededAt: new Date().toISOString(), users: U, applications, reminded: [], patients, referrals, appointments, notes, plans, hep, hepLog, messages, comments, documents, reports, events, notifications, audit });
}

function loadDB() {
  try { const s = localStorage.getItem(STORE_KEY); if (s) { const d = JSON.parse(s); if (d.v === DB_VERSION && Date.now() - new Date(d.seededAt) < 3 * 864e5) { DB = d; return; } } } catch (e) { }
  DB = seed(); saveDB();
}
function saveDB() { try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch (e) { } }
function resetDB() { DB = seed(); saveDB(); }

/* ═══════════ Lookups ═══════════ */
const user = id => DB.users.find(u => u.id === id);
const patient = id => DB.patients.find(p => p.id === id);
const referralOf = pid => DB.referrals.filter(r => r.patientId === pid).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
const notesOf = pid => DB.notes.filter(n => n.patientId === pid).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
const signedNotes = pid => notesOf(pid).filter(n => n.status === 'signed');
const apptsOf = pid => DB.appointments.filter(a => a.patientId === pid).sort((a, b) => a.start.localeCompare(b.start));
const upcomingOf = pid => apptsOf(pid).filter(a => new Date(a.start) > new Date(Date.now() - 3600e3) && ['scheduled', 'confirmed', 'reschedule-requested'].includes(a.status));
const exercise = id => HEP_LIBRARY.find(e => e.id === id);
const nameOf = id => (user(id) || {}).name || 'AYO';

/* Patient-facing stage: Referral received → Under review → Provider assigned → Treatment active → Completed */
const STAGES = ['Referral received', 'Under review', 'Therapist assigned', 'Treatment active', 'Completed'];
function stageIndex(r) {
  if (!r) return 0;
  return { 'New': 0, 'Under Review': 1, 'Awaiting Information': 1, 'Verified': 1, 'Assigned': 2, 'In Progress': 3, 'Completed': 4, 'Declined': 1 }[r.status] ?? 0;
}

/* ═══════════ Access control ═══════════
   One patient record; access is derived from the care relationship, never from the screen. */
function accessLevel(u, pid) {
  if (!u || !pid) return 'none';
  if (u.role === 'admin') return 'none'; // coordinators never get clinical access; they use opsView() below
  if (u.role === 'patient') { if (u.patientId !== pid) return 'none'; return !u.caregiver || careGrant(u) ? 'self' : 'none'; }
  if (u.role === 'clinic') return 'none'; // front desk: operational views only, see clinicPatients()
  const p = patient(pid);
  const refs = DB.referrals.filter(r => r.patientId === pid);
  if (u.role === 'physician' || u.role === 'doctor') {
    if (refs.some(r => r.physicianId === u.id)) return 'full';
    if (p && (p.doctorId === u.id || (p.doctors || []).some(d => d.userId === u.id))) return 'full';
    return 'none';
  }
  if (u.role === 'provider') {
    if (refs.some(r => r.providerId === u.id)) return 'full';
    if (p && (p.providerId === u.id || (p.providers || []).some(pr => pr.userId === u.id))) return 'full';
    if (refs.some(r => r.status === 'Verified' && !r.providerId)) return 'preview';
  }
  return 'none';
}
function myPatients(u) {
  return DB.patients.filter(p => accessLevel(u, p.id) === 'full');
}
function myReferrals(u) {
  if (u.role === 'physician') return DB.referrals.filter(r => r.physicianId === u.id);
  if (u.role === 'provider') return DB.referrals.filter(r => r.providerId === u.id || (r.status === 'Verified' && !r.providerId));
  return DB.referrals.filter(r => r.patientId === u.patientId);
}
function visibleEvents(u, pid) {
  const lvl = accessLevel(u, pid); if (lvl === 'none' || lvl === 'preview') return [];
  const role = u.role;
  return DB.events.filter(e => e.patientId === pid && e.vis.includes(role)).sort((a, b) => b.at.localeCompare(a.at));
}
function audit(action, patientId) {
  if (!S.user) return;
  DB.audit.push({ id: uid('x'), at: new Date().toISOString(), userId: S.user.id, action, patientId });
}
function logEvent(patientId, type, text, vis, icon, tone = '') {
  DB.events.push({ id: uid('e'), patientId, type, at: new Date().toISOString(), text, vis, icon, tone });
}
function notify(userId, text, go) {
  if (!userId) return;
  DB.notifications.push({ id: uid('n'), userId, text, at: new Date().toISOString(), read: false, go });
  // patient notifications also reach active family members
  const u = user(userId);
  if (u && u.role === 'patient' && !u.caregiver) careMembers(u.patientId).forEach(c => DB.notifications.push({ id: uid('n'), userId: c.userId, text: text.replace(/^Your /, firstName(patient(u.patientId).name) + '’s '), at: new Date().toISOString(), read: false, go }));
}
/* Operational view for AYO coordinators: who, where, which service and where the referral stands.
   No diagnosis, history, notes, measurements, documents or messages. */
function opsView(r) {
  const p = patient(r.patientId);
  return { id: r.id, patientId: p.id, name: p.name, brgy: p.address.brgy, city: p.address.city, services: r.services, urgency: r.urgency, arrangement: r.arrangement, source: r.source, status: r.status, createdAt: r.createdAt, updatedAt: r.updatedAt, physicianId: r.physicianId, providerId: r.providerId, doctorName: r.doctorName, offeredTo: r.offeredTo };
}
const SPEC_HINTS = [[/knee|hip|ankle|shoulder|fracture|arthroplast|back pain|orthop/i, 'Orthopedic'], [/post-?op|after .*(surgery|replacement|fixation)|status post/i, 'Post-operative'], [/stroke|hemipar|neuro|parkinson/i, 'Neurologic'], [/fall|decondition|elder|balance/i, 'Geriatric'], [/sport|basketball|athlet/i, 'Sports'], [/child|pediatric|developmental/i, 'Pediatric']];
function neededSpecialties(r) { const t = [r.reason, r.objectives, (r.services || []).join(' ')].join(' '); return SPEC_HINTS.filter(([re]) => re.test(t)).map(x => x[1]); }
function activeLoad(uid_) { return DB.referrals.filter(r => r.providerId === uid_ && ['Assigned', 'In Progress'].includes(r.status)).length; }
/* Rule-based suggestions (service area, discipline, specialty, caseload). A person decides; the therapist still chooses to accept. */
function matchProviders(r) {
  const p = patient(r.patientId), need = neededSpecialties(r), wantsOT = (r.services || []).some(s => /occupational/i.test(s)), wantsPT = (r.services || []).some(s => /physical/i.test(s));
  return DB.users.filter(u => u.role === 'provider' && u.prc === 'Verified').map(u => {
    const why = []; let score = 0; const isOT = /occupational/i.test(u.title || '');
    if ((u.areas || []).includes(p.address.brgy)) { score += 3; why.push('Serves ' + p.address.brgy); }
    if ((wantsOT && isOT) || (wantsPT && !isOT)) { score += 2; why.push(isOT ? 'Occupational therapist' : 'Physical therapist'); }
    const sp = (u.specialties || []).filter(s => need.includes(s)); if (sp.length) { score += sp.length; why.push(sp.join(', ')); }
    const load = activeLoad(u.id); if (load <= 2) score += 1; why.push(plural(load, 'active patient'));
    return { u, score, why, load, inArea: (u.areas || []).includes(p.address.brgy) };
  }).sort((a, b) => b.score - a.score || a.load - b.load);
}
/* Reminders: created once per visit or day. In this prototype they appear as in-app notifications; no SMS is sent. */
function runReminders() {
  const u = S.user; if (!u) return; DB.reminded = DB.reminded || []; let n = 0;
  const once = (key, fn) => { if (DB.reminded.includes(key)) return; DB.reminded.push(key); fn(); n++; };
  if (u.role === 'patient') {
    const p = patient(u.patientId), pref = Object.assign({ visits: true, exercises: true }, p.reminders);
    if (pref.visits) upcomingOf(p.id).filter(a => new Date(a.start) - Date.now() < 26 * 3600e3).forEach(a => once('v|' + a.id + '|' + a.start, () => notify(u.id, `Reminder: ${a.title.toLowerCase()} ${fmtDay(a.start).toLowerCase()} at ${fmtTime(a.start)}${a.status === 'scheduled' ? '. Please confirm.' : '.'}`, { v: 'p_appts' })));
    const hep = DB.hep.filter(h => h.patientId === p.id), left = hep.filter(h => !doneToday(h.id)).length;
    if (pref.exercises && left && new Date().getHours() >= 16 && (typeof exerciseGate !== 'function' || exerciseGate(p.id).state === 'ok')) once('x|' + p.id + '|' + dayKey(new Date().toISOString()), () => notify(u.id, `Reminder: ${left} of ${hep.length} home exercises left today.`, { v: 'p_care' }));
  }
  if (u.role === 'provider') DB.appointments.filter(a => a.providerId === u.id && a.status === 'scheduled' && daysFromToday(a.start) === 1).forEach(a => once('t|' + a.id + '|' + a.start, () => notify(u.id, `${patient(a.patientId).name} has not confirmed tomorrow’s ${fmtTime(a.start)} visit.`, { v: 't_schedule' })));
  if (n) saveDB();
}
function patientUser(pid) { return DB.users.find(u => u.patientId === pid); }
function measureSeries(pid, key) {
  return signedNotes(pid).filter(n => n.measures && n.measures[key] != null).map(n => ({ at: n.createdAt, v: n.measures[key], label: n.type === 'assessment' ? t('Start') : n.type === 'discharge' ? t('End') : 'S' + n.sessionNo }));
}
function adherence(pid, days = 7) {
  const items = DB.hep.filter(h => h.patientId === pid); if (!items.length) return { pct: 0, days: [] };
  const out = []; let done = 0;
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(dAt(-i)); const c = DB.hepLog.filter(l => l.patientId === pid && l.day === k).length;
    out.push({ k, c, n: items.length, d: new Date(dAt(-i)) }); done += Math.min(c, items.length);
  }
  return { pct: done / (items.length * days), days: out };
}

/* ═══════════ Release 2 helpers ═══════════ */
/* Family access */
function careGrant(u) { const p = u && patient(u.patientId); return p && (p.careCircle || []).find(c => c.userId === u.id && c.status === 'active'); }
function careMembers(pid) { const p = patient(pid); return ((p && p.careCircle) || []).filter(c => c.status === 'active' && c.userId); }
const CARE_PERMS = [['progress', 'See progress and reports'], ['vitals', 'See and add vital signs'], ['visits', 'Confirm and reschedule visits'], ['exercises', 'Mark exercises and daily check-ins'], ['message', 'Message the care team'], ['pay', 'Pay for sessions']];
/* What the signed-in person may do on the patient side. Patients may do everything; family only what was granted. */
function can(perm) { const u = S.user; if (!u || u.role !== 'patient') return false; if (!u.caregiver) return true; const g = careGrant(u); return !!(g && g.perms[perm]); }
/* Payments */
const peso = n => '₱' + Number(n || 0).toLocaleString('en-PH');
function feeOf(providerId) { return (user(providerId) || {}).fee || 0; }
function apptPaid(a) { return DB.payments.some(p => p.status === 'paid' && p.items.some(i => i.apptId === a.id)); }
function balanceOf(pid) { const items = apptsOf(pid).filter(a => a.status === 'completed' && !a.packageId && !apptPaid(a) && feeOf(a.providerId)); return { items, total: items.reduce((s, a) => s + feeOf(a.providerId), 0) }; }
function activePackage(pid, providerId) { return DB.packages.find(k => k.patientId === pid && k.providerId === providerId && k.used < k.visits); }
function applyPackage(a) { if (!a || a.packageId || apptPaid(a)) return; const k = activePackage(a.patientId, a.providerId); if (k) { a.packageId = k.id; k.used++; } }
/* Daily check-ins: patient-reported, never shown as clinical measurements */
function checkinsOf(pid) { return DB.checkins.filter(c => c.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)); }
function checkinToday(pid) { const k = dayKey(new Date().toISOString()); return DB.checkins.find(c => c.patientId === pid && c.day === k); }
function checkinFlag(pid) {
  const l = checkinsOf(pid).slice(-3); if (!l.length) return null; const last = l[l.length - 1];
  if (last.pain >= 8) return { level: 'high', text: 'Reported pain ' + last.pain + '/10' };
  if (l.length === 3 && l[2].pain - l[0].pain >= 2) return { level: 'rising', text: 'Pain rising: ' + l.map(c => c.pain).join(' → ') + ' over the last 3 check-ins' };
  if (l.length === 3 && l.every(c => c.trend === 'worse')) return { level: 'worse', text: 'Feeling worse 3 check-ins in a row' };
  return null;
}
/* Ratings: visible to the AYO network team only */
function ratingFor(apptId) { return DB.ratings.find(r => r.apptId === apptId); }
/* Clinics */
function clinicOf(u) { return u && DB.clinics.find(c => c.id === u.clinicId); }
function clinicTherapists(c) { return c ? c.members.filter(m => m.role === 'Therapist').map(m => user(m.userId)).filter(Boolean) : []; }
function clinicPatients(c) { const ids = clinicTherapists(c).map(u => u.id); return DB.patients.filter(p => DB.referrals.some(r => r.patientId === p.id && ids.includes(r.providerId))); }
/* Referral sources */
const CHANNELS = ['Physician', 'Hospital or clinic', 'Facebook', 'Google', 'Family or friend', 'Other'];
