#!/usr/bin/env bash
# Rebuilds app/ayo-app.html from the source parts. Run from the src/ folder.
set -e
cat 02_core.js 02c_dict.js 03_data.js 04_app.js 02b_i18n.js 05_patient.js 06_physician.js 06b_physician_plus.js 07_provider.js 07b_admin.js 07c_provider_plus.js 07d_clinic.js 07e_offline.js 07f_devices.js 07g_vitals.js 07h_vitals_patient.js 07i_vitals_clinic.js 07j_vitals_i18n.js 07k_teleconsult.js 07l_websites.js 07m_pharmacy_data.js 07n_erx_pharmacy.js 07o_lalamove_pay.js 07q_case_stream.js 07r_geo_watch_ai.js 08_auth.js > "${TMPDIR:-/tmp}/ayo_all.js"
node --check "${TMPDIR:-/tmp}/ayo_all.js"
{ cat 01_head.html; echo '<script>'; cat "${TMPDIR:-/tmp}/ayo_all.js"; echo '</script>'; echo '</body></html>'; } > ../app/ayo-app.html
echo "Built ../app/ayo-app.html"
