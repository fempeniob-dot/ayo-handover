# 17. Glossary

Purpose: terms, acronyms and local context used across AYO.

## Healthcare and rehabilitation
| Term | Meaning |
|---|---|
| PT | Physical therapist / physical therapy. In the Philippines licensed therapists often sign as **PTRP** (Physical Therapist, Registered Professional). |
| OT | Occupational therapist / occupational therapy. **OTRP** = Occupational Therapist, Registered Professional. |
| SLP | Speech-language pathologist. A later adjacent specialty for AYO. |
| Physiatrist | Rehabilitation medicine physician. Required for the PhilHealth rehabilitation package assessment. |
| Referral | A physician's request that a patient receive PT/OT. In AYO it moves through New, Under Review, Awaiting Information, Verified, Assigned, In Progress, Completed or Declined. |
| Initial assessment | First therapist visit; sets baselines, measures, goals and the plan of care. Signing it starts treatment. |
| SOAP note | Subjective, Objective, Assessment, Plan: the standard clinical note format used for sessions. |
| Amendment | A correction added to a signed note with author, time and reason; the original text never changes. |
| HEP | Home exercise program: exercises assigned with a dose, checked off daily. |
| Outcome measure | A tracked clinical value (pain, knee flexion, balance score, grip strength and so on). Only from signed notes. |
| Precaution | A safety instruction on the referral, e.g. "Monitor blood pressure before exercise; hold if above 180/100." |
| Vitals | Blood pressure (systolic/diastolic, mmHg), heart rate (bpm), SpO2 (oxygen saturation, %), temperature (°C), weight (kg). |
| Watch / Hold / Urgent | AYO alert levels for vitals outside limits. See 07_vitals_and_escalation.md. |
| Re-check | A second reading after 5 minutes rest before a hold or urgent alert goes out (unless red-flag symptoms). |
| Red-flag symptom | Chest pain, trouble breathing, new weakness or numbness (urgent); severe headache, dizziness, blurred vision (raise one level). |
| GATT | Bluetooth Low Energy profile standard used by health devices (Blood Pressure 0x1810, Heart Rate 0x180D, Pulse Oximeter 0x1822, Health Thermometer 0x1809). |
| SFLOAT / FLOAT | IEEE 11073 number formats used inside those Bluetooth messages. |

## Philippine context
| Term | Meaning |
|---|---|
| Cebu City, Metro Cebu | Launch market: Cebu City, Mandaue, Lapu-Lapu, Talisay. |
| Barangay | Smallest local government unit; addresses and service areas are by barangay (Talamban, Banilad, Mabolo, Lahug, Guadalupe and so on). |
| Bisaya / Cebuano (ceb) | Main language in Cebu. One of AYO's three patient languages. |
| Tagalog / Filipino (fil) | National language. One of AYO's three patient languages. |
| PRC | Professional Regulation Commission; issues and verifies professional licenses. |
| PhilHealth | National health insurer; has a physical medicine and rehabilitation benefit package (Circular 2025-0003, per the strategy transcript, unverified). |
| DOH | Department of Health. |
| NPC | National Privacy Commission (enforces the Data Privacy Act). |
| RA 10173 | Data Privacy Act of 2012. Health data is sensitive personal information. |
| RA 5680 | Physical and Occupational Therapy Law. |
| RA 11241 | Philippine Occupational Therapy Law. |
| PMA Code of Ethics | Philippine Medical Association rules; prohibits referral commissions. |
| PPA | Philippine Physical Therapy Association (a professional body; channel for therapist recruitment). |
| OFW | Overseas Filipino worker. Many family caregivers manage a parent's care from abroad (e.g. Joy in Dubai). |
| GCash, Maya | Philippine e-wallets; AYO simulates payment through them. |
| HMO | Health maintenance organisation (private health plans). |
| LGU | Local government unit. |
| 911 | Philippine national emergency hotline. |
| ₱ / PHP | Philippine peso. |

## AYO product terms
| Term | Meaning |
|---|---|
| Network team / coordinator | AYO staff who verify therapists, route referrals and watch alerts. Operational access only. |
| Clinic front desk | Clinic staff account: schedule and payments for the clinic's therapists, no clinical access. |
| Care circle / family access | Family members invited by the patient with specific permissions. |
| Trip status | Therapist's "on the way", "arrived", "checked out" states for a home visit. |
| Outbox | Device-side queue for signed notes and alerts made offline. |
| Digest | Weekly physician summary (simulated email). |
| Connected devices | Patient profile section for smartwatch readings (Huawei import). |
| ayo-vitals | The command-line tool that pulls Huawei Health Kit data into an AYO readings file. |
| Demo data | Synthetic seed data, always labelled; resets from the account menu. |
| Artifact | The claude.ai-hosted copy of the app used for review. |

## Related files
00_START_HERE.md, 06_product_spec.md, 07_vitals_and_escalation.md, 11_compliance_safety_ethics.md
