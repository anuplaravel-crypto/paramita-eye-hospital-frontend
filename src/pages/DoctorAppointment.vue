<template>
  <div class="doctor-consultation">
    <header class="page-head consultation-head">
      <div>
        <RouterLink class="back-link" :to="{ name: 'doctor.appointments' }"><ArrowLeft :size="16" /> My Appointments</RouterLink>
        <h1 class="page-title">{{ isInvestigationPage ? 'Investigation Order' : 'Consultation (পরামর্শ) & Prescription' }} <span>#{{ appointment?.serial_number || route.params.serialNumber }}</span></h1>
        <p class="page-sub">{{ isInvestigationPage ? 'Prepare a separate investigation request for the patient to take to the cash counter.' : 'Record the doctor’s examination and assessment (পরীক্ষা ও মূল্যায়ন) before prescribing.' }}</p>
      </div>
      <div class="head-actions">
        <span v-if="appointment" class="badge detail-status" :class="statusClass(appointment.status)">{{ statusLabel(appointment.status) }}</span>
        <button v-if="appointment?.status === 'waiting'" class="btn btn-primary" type="button" :disabled="starting" @click="startPrescription">
          <LoaderCircle v-if="starting" :size="17" class="spin" />
          <FilePlus2 v-else :size="17" />
          {{ starting ? 'Starting…' : 'Start consultation (পরামর্শ শুরু করুন)' }}
        </button>
      </div>
    </header>

    <div v-if="errorMessage" class="appointment-error" role="alert">
      <span>{{ errorMessage }}</span>
      <button class="btn btn-outline btn-sm" type="button" @click="loadAppointment">Try again</button>
    </div>

    <section v-if="loading" class="card detail-empty" role="status">Loading appointment…</section>
    <template v-else-if="appointment">
      <div class="visit-sticky-block" :class="{ 'visit-sticky-block-static': isInvestigationPage }">
      <div class="visit-context-row" :class="{ 'visit-context-row-investigation': isInvestigationPage }">
        <section class="patient-banner card">
          <div class="patient-avatar"><UserRound :size="23" /></div>
          <div class="patient-banner-name"><span>Patient (রোগী)</span><strong>{{ appointment.name }}</strong><small v-if="appointment.patient_code" class="patient-code-label">Patient ID · {{ appointment.patient_code }}</small></div>
          <div class="patient-banner-detail"><span>Age / Gender (বয়স / লিঙ্গ)</span><strong>{{ appointment.age }} years · <span class="capitalize">{{ appointment.gender }}</span></strong></div>
          <div class="patient-banner-detail"><span>Phone (ফোন)</span><strong>{{ appointment.phone }}</strong></div>
          <div class="patient-banner-detail"><span>Visit date (ভিজিটের তারিখ)</span><strong>{{ formatDate(appointment.date) }}</strong></div>
          <div class="patient-serial"><span>Serial (সিরিয়াল)</span><strong>{{ appointment.serial_number }}</strong></div>
        </section>

        <section v-if="!isInvestigationPage" class="card patient-history-card" :class="{ 'is-open': patientHistoryOpen }">
          <header class="patient-history-header">
            <div><h2>Previous visit history</h2><span>{{ previousVisits.length }} linked visit{{ previousVisits.length === 1 ? '' : 's' }}</span></div>
            <button class="btn btn-outline btn-sm" type="button" :aria-expanded="patientHistoryOpen" @click="patientHistoryOpen = !patientHistoryOpen">
              {{ patientHistoryOpen ? 'Hide history' : 'View history' }} <ChevronDown :size="15" :class="{ 'history-chevron-open': patientHistoryOpen }" />
            </button>
          </header>
          <div v-if="patientHistoryOpen" class="patient-history-content">
            <p v-if="!previousVisits.length" class="patient-history-empty">No previous visit history is linked to this patient.</p>
            <article v-for="visit in previousVisits" :key="visit.serial_number" class="patient-history-visit">
              <header>
                <button class="patient-history-visit-toggle" type="button" :aria-expanded="isPreviousVisitExpanded(visit.serial_number)" @click="togglePreviousVisit(visit.serial_number)">
                  <strong>Visit #{{ visit.serial_number }}</strong><ChevronDown :size="15" :class="{ 'history-chevron-open': isPreviousVisitExpanded(visit.serial_number) }" />
                </button>
                <time>{{ formatDate(visit.date) }}</time>
              </header>
              <div v-if="isPreviousVisitExpanded(visit.serial_number)" class="patient-history-visit-details">
                <p v-if="!hasPreviousVisitDetails(visit)" class="patient-history-empty-visit">No clinical details were saved for this visit.</p>
                <template v-else>
                  <p v-if="visit.consultation.chief_complaint"><strong>Chief complaint:</strong> {{ visit.consultation.chief_complaint }}</p>
                  <p v-if="visit.consultation.affected_eye || visit.consultation.visual_acuity"><strong>Eye / visual acuity:</strong> {{ [visit.consultation.affected_eye, visit.consultation.visual_acuity].filter(Boolean).join(' · ') }}</p>
                  <p v-if="visit.consultation.operation_procedure || visit.consultation.operation_eye_side || visit.consultation.operation_anesthesia"><strong>Surgery advice:</strong> {{ [visit.consultation.operation_procedure, visit.consultation.operation_eye_side, visit.consultation.operation_anesthesia].filter(Boolean).join(' · ') }}</p>
                  <p v-if="visit.consultation.examination_findings"><strong>Examination:</strong> {{ visit.consultation.examination_findings }}</p>
                  <p v-if="visit.consultation.assessment"><strong>Assessment:</strong> {{ visit.consultation.assessment }}</p>
                  <p v-if="visit.consultation.notes"><strong>Notes:</strong> {{ visit.consultation.notes }}</p>
                  <p v-if="visit.consultation.follow_up_plan || visit.consultation.follow_up_note"><strong>Follow-up:</strong> {{ [visit.consultation.follow_up_plan, visit.consultation.follow_up_note].filter(Boolean).join(' · ') }}</p>
                  <div v-for="prescription in (visit.consultation.prescriptions || [])" :key="prescription.stage" class="patient-history-prescription">
                    <strong>Prescription{{ prescription.stage ? ` · ${prescription.stage}` : '' }}</strong>
                    <ul><li v-for="(item, index) in prescription.items" :key="`${item.medicine_name}-${index}`"><strong>{{ item.medicine_name }}</strong><span>{{ [item.strength, item.dose, item.frequency, item.duration, item.eye_side, item.instructions].filter(Boolean).join(' · ') }}</span></li></ul>
                  </div>
                </template>
              </div>
            </article>
          </div>
        </section>
      </div>

      <div v-if="catalogError" class="appointment-error" role="alert"><span>{{ catalogError }}</span><button class="btn btn-outline btn-sm" type="button" @click="loadClinicalCatalogs">Retry catalog</button></div>

      <nav class="consultation-tabs" aria-label="Doctor visit pages">
        <RouterLink v-if="isInvestigationPage" class="visit-page-link" :to="{ name: 'doctor.appointment', params: { serialNumber: route.params.serialNumber } }"><Stethoscope :size="17" /> Consultation & Prescription</RouterLink>
        <button v-if="!isInvestigationPage" class="visit-page-link visit-tab-button" :class="{ active: activeClinicalTab === 'consultation' }" type="button" role="tab" :aria-selected="activeClinicalTab === 'consultation'" @click="activeClinicalTab = 'consultation'"><Stethoscope :size="17" /> Consultation (পরামর্শ)</button>
        <button v-if="!isInvestigationPage" class="visit-page-link visit-tab-button" :class="{ active: activeClinicalTab === 'prescription' }" type="button" role="tab" :aria-selected="activeClinicalTab === 'prescription'" @click="openPrescriptionTab"><Pill :size="17" /> Prescription</button>
        <RouterLink class="visit-page-link" :class="{ active: isInvestigationPage }" :to="{ name: 'doctor.appointment.investigations', params: { serialNumber: route.params.serialNumber } }"><FlaskConical :size="17" /> Investigation & follow-up</RouterLink>
      </nav>
      </div>

      <section v-if="!isInvestigationPage" class="workspace-grid clinical-tab-workspace" :class="{ 'consultation-full-width': activeClinicalTab === 'consultation' }">
        <div class="clinical-main-column">
      <template v-if="activeClinicalTab === 'consultation'">
        <div class="card workspace-card">
          <div class="section-heading">
            <div class="section-icon blue"><Stethoscope :size="18" /></div>
          <div><h2>Consultation notes (পরামর্শের নোট)</h2><p>Record the patient’s symptoms and examination findings (রোগীর লক্ষণ ও পরীক্ষার পর্যবেক্ষণ লিখুন)।</p></div>
          </div>
          <div class="form-grid">
            <div class="field full complaint-picker">
              <label>Select Complaint</label>
              <div id="complaint-picker-menu" class="complaint-picker-menu">
                <div class="complaint-picker-search-row">
                  <input v-model="complaintSearch" class="complaint-picker-search" type="search" placeholder="Search complaints..." aria-label="Search complaints" />
                  <button class="icon-btn complaint-add-button" type="button" aria-label="Add complaint" title="Add complaint" @click="openComplaintCreateModal"><Plus :size="17" /></button>
                </div>
                <div class="complaint-picker-list">
                  <label v-for="complaint in filteredComplaintOptions" :key="complaint.id" class="complaint-picker-option">
                    <input type="checkbox" :checked="selectedComplaintIds.includes(Number(complaint.id))" @change="toggleComplaint(complaint, $event.target.checked)" />
                    <span>{{ complaint.name }}</span>
                  </label>
                  <p v-if="!filteredComplaintOptions.length" class="complaint-picker-empty">{{ complaintOptions.length ? 'No complaints match your search.' : 'No active complaints are available.' }}</p>
                </div>
              </div>
              <div v-if="selectedComplaints.length" class="selected-complaint-list" aria-label="Selected complaints">
                <span v-for="complaint in selectedComplaints" :key="complaint.id" class="selected-complaint-chip">{{ complaint.name }}<button type="button" :aria-label="'Remove ' + complaint.name" @click="toggleComplaint(complaint, false)"><X :size="13" /></button></span>
              </div>
            </div>
            <div class="clinical-summary-card full">
              <label class="field"><span>Chief complaint (প্রধান অভিযোগ) <b>*</b></span><textarea v-model="chiefComplaintText" rows="3" placeholder="What problem brought the patient in today?"></textarea></label>
              <div class="clinical-summary-eye-fields">
                <label class="field"><span>Affected eye (আক্রান্ত চোখ)</span><select v-model="notes.eye"><option value="Both">Both eyes</option><option value="Right">Right eye</option><option value="Left">Left eye</option><option value="Not specified">Not specified</option></select></label>
                <div class="field">
                  <div class="acuity-field-heading">
                    <label for="right-visual-acuity">Right eye (R / OD)</label>
                    <button class="icon-btn acuity-add-button" type="button" aria-label="Add right eye visual acuity option" title="Add right eye option" @click="openAcuityOptionModal('right_eye')"><Plus :size="17" /></button>
                  </div>
                  <select id="right-visual-acuity" v-model="visualAcuity.right" class="input">
                    <option value="">Not recorded</option>
                    <option v-if="visualAcuity.right && !rightVisualAcuityOptions.some((option) => option.value === visualAcuity.right)" :value="visualAcuity.right">{{ visualAcuity.right }}</option>
                    <option v-for="option in rightVisualAcuityOptions" :key="option.id" :value="option.value">{{ option.label }}</option>
                  </select>
                </div>
                <div class="field">
                  <div class="acuity-field-heading">
                    <label for="left-visual-acuity">Left eye (L / OS)</label>
                    <button class="icon-btn acuity-add-button" type="button" aria-label="Add left eye visual acuity option" title="Add left eye option" @click="openAcuityOptionModal('left_eye')"><Plus :size="17" /></button>
                  </div>
                  <select id="left-visual-acuity" v-model="visualAcuity.left" class="input">
                    <option value="">Not recorded</option>
                    <option v-if="visualAcuity.left && !leftVisualAcuityOptions.some((option) => option.value === visualAcuity.left)" :value="visualAcuity.left">{{ visualAcuity.left }}</option>
                    <option v-for="option in leftVisualAcuityOptions" :key="option.id" :value="option.value">{{ option.label }}</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="clinical-pair-card clinical-diagnosis-pair full">
              <label class="field"><span>Examination findings (পরীক্ষার পর্যবেক্ষণ)</span><textarea v-model="notes.examination" rows="5" placeholder="Enter relevant eye examination findings"></textarea></label>
              <label class="field"><span>Assessment / diagnosis (মূল্যায়ন / রোগ নির্ণয়)</span><textarea v-model="notes.assessment" rows="5" placeholder="Doctor assessment or diagnosis"></textarea></label>
            </div>
            <div class="clinical-pair-card clinical-advice-pair full">
              <div class="field advice-picker">
                <span>Select advice</span>
                <div class="advice-checkbox-list">
                  <label v-for="option in adviceOptions" :key="option.id" class="advice-picker-option">
                    <input type="checkbox" :checked="isAdviceSelected(option)" @change="toggleAdvice(option, $event.target.checked)" />
                    <span>{{ option.advice }}</span>
                  </label>
                  <p v-if="!adviceOptions.length" class="advice-picker-empty">No active advice options are available.</p>
                </div>
              </div>
              <div class="field advice-picker">
                <span>Next Visit</span>
                <div class="advice-checkbox-list next-visit-checkbox-list">
                  <label v-for="option in nextVisitOptions" :key="option.id" class="advice-picker-option">
                    <input type="radio" name="next-visit-advice" :checked="isAdviceSelected(option, nextVisitAdvice, 'next_visit')" @change="toggleAdvice(option, true, 'next_visit')" />
                    <span>{{ option.next_visit }}</span>
                  </label>
                  <p v-if="!nextVisitOptions.length" class="advice-picker-empty">No active next-visit options are available.</p>
                </div>
              </div>
            </div>
            <label class="field full"><span>Additional notes (অতিরিক্ত নোট)</span><textarea v-model="notes.plan" rows="4" placeholder="Follow-up advice or other clinical notes"></textarea></label>
          </div>
          <div class="info-note"><FileText :size="17" /><p>Patient details were entered by the assistant (সহকারী রোগীর তথ্য দিয়েছেন)। Check them before saving clinical notes (নোট সংরক্ষণের আগে তথ্য যাচাই করুন)।</p></div>
        </div>

      </template>

      <section v-else class="card workspace-card">
        <div class="section-heading prescription-heading">
          <div class="section-icon violet"><Pill :size="18" /></div>
          <div><h2>Prescription</h2><p>Select medicines and enter the patient’s instructions.</p></div>
          <label class="field stage-select"><span>Prescription stage</span><select v-model="prescriptionStage" @change="loadPrescriptionStage"><option value="initial">Initial prescription</option><option value="follow_up">After report review</option></select></label>
        </div>
        <div class="medicine-list">
          <article v-for="(row, index) in medicines" :key="row.key" class="medicine-row">
            <div class="medicine-row-head"><strong>Medicine {{ index + 1 }}</strong><button class="icon-button danger" type="button" aria-label="Remove medicine" @click="removeMedicine(row.key)"><Trash2 :size="16" /></button></div>
            <div class="medicine-fields">
              <div class="medicine-primary-fields">
              <div class="field medicine-name">
                <span>Medicine <b>*</b></span>
                <div class="medicine-combobox">
                  <div class="medicine-combobox-control">
                    <Search :size="16" aria-hidden="true" />
                    <input
                      v-model="row.medicineSearch"
                      type="search"
                      role="combobox"
                      aria-autocomplete="list" aria-label="Medicine"
                      :aria-expanded="row.medicineSearchOpen ? 'true' : 'false'"
                      :disabled="catalogLoading"
                      :placeholder="catalogLoading ? 'Loading medicines…' : medicineOptions.length ? 'Search or select a medicine' : 'No active medicines in catalog'"
                      @focus="openMedicineSearch(row)"
                      @input="filterMedicineSearch(row)"
                      @keydown.enter.prevent="selectFirstMedicine(row)"
                      @keydown.esc="row.medicineSearchOpen = false"
                      @blur="closeMedicineSearch(row)"
                    />
                    <button class="medicine-combobox-toggle" type="button" :disabled="catalogLoading || !medicineOptions.length" :aria-label="row.medicineSearchOpen ? 'Close medicine list' : 'Open medicine list'" @mousedown.prevent @click="toggleMedicineSearch(row)">
                      <ChevronDown :size="16" />
                    </button>
                  </div>
                  <div v-if="row.medicineSearchOpen" class="medicine-combobox-options">
                    <div role="listbox">
                      <div v-if="!filteredMedicineOptions(row).length" class="medicine-combobox-empty">{{ catalogLoading ? 'Loading medicines…' : row.medicineSearch.trim() ? 'No medicines match your search.' : 'Type a medicine name to search.' }}</div>
                      <button v-for="medicine in filteredMedicineOptions(row)" :key="medicine.id" class="medicine-combobox-option" type="button" role="option" :aria-selected="Number(row.medicine_id) === Number(medicine.id)" @pointerdown.prevent="selectMedicine(row, medicine)">
                        {{ medicine.name }}
                      </button>
                    </div>
                    <button v-if="row.medicineSearch.trim() && !filteredMedicineOptions(row).length && !catalogLoading" class="medicine-combobox-create" type="button" @pointerdown.prevent="startMedicineCreate(row)">
                      <Plus :size="15" /> Add “{{ row.medicineSearch.trim() }}” to medicine catalog
                    </button>
                  </div>
                </div>
              </div>
              <label class="field"><span>Strength</span><input v-model="row.strength" placeholder="e.g. 0.5%" /></label>
              <label v-if="showEyeSide(row)" class="field"><span>Eye Side</span><select v-model="row.eye_side"><option value="">Select eye side</option><option>Both eyes</option><option>Right eye</option><option>Left eye</option></select></label>
              <label class="field"><span>Dose</span><select v-model="row.dose" :disabled="!selectedMedicine(row) || !doseOptionsFor(row).length"><option value="">{{ selectedMedicine(row) ? (doseOptionsFor(row).length ? 'Select dose' : 'No dose options configured') : 'Select a medicine first' }}</option><option v-if="row.dose && !hasDoseOption(row)" :value="row.dose">{{ row.dose }} (current)</option><option v-for="option in doseOptionsFor(row)" :key="option.id" :value="option.dose">{{ option.dose }}</option></select></label>
              <label class="field"><span>Frequency</span><select v-model="row.frequency" :disabled="!frequencyOptions.length"><option value="">{{ frequencyOptions.length ? 'Select frequency' : 'No frequency options configured' }}</option><option v-if="row.frequency && !frequencyOptions.some((option) => option.frequency === row.frequency)" :value="row.frequency">{{ row.frequency }} (current)</option><option v-for="option in frequencyOptions" :key="option.id" :value="option.frequency">{{ option.frequency }}</option></select></label>
              <label class="field"><span>Duration</span><select v-model="row.duration" :disabled="!durationOptions.length"><option value="">{{ durationOptions.length ? 'Select duration' : 'No duration options configured' }}</option><option v-if="row.duration && !durationOptions.some((option) => option.duration === row.duration)" :value="row.duration">{{ row.duration }} (current)</option><option v-for="option in durationOptions" :key="option.id" :value="option.duration">{{ option.duration }}</option></select></label>
              <label v-if="showMealTiming(row)" class="field meal-timing-field"><span>Meal Time</span><select v-model="row.meal_timing" :disabled="!mealTimingOptionsFor(row).length"><option value="">{{ mealTimingOptionsFor(row).length ? 'Select meal timing' : 'No meal timing options configured' }}</option><option v-for="option in mealTimingOptionsFor(row)" :key="option.id" :value="option.meal_timing">{{ mealTimingOptionLabel(option.meal_timing) }}</option></select></label>
              </div>
              <div class="medicine-secondary-fields">
              <label class="field"><span>Route</span><input v-model="row.route" placeholder="e.g. Ophthalmic, oral" /></label>
              <label class="field medicine-instructions"><span>Instructions</span><input v-model="row.instructions" placeholder="Enter instructions" /></label>
              </div>
            </div>
          </article>
        </div>
        <button class="btn btn-outline add-medicine" type="button" @click="addMedicine"><Plus :size="16" /> Add another medicine</button>
      </section>
        </div>
        <aside v-if="activeClinicalTab !== 'consultation'" class="side-column clinical-review-column">
          <div class="card side-card report-list-card">
            <div class="side-title"><FileCheck2 :size="17" /><h2>Investigation reports</h2><span class="report-count">{{ appointment?.consultation?.investigation_reports?.length || 0 }}</span></div>
            <div v-if="appointment?.consultation?.investigation_reports?.length" class="submitted-report-list">
              <article v-for="report in appointment.consultation.investigation_reports" :key="report.id" class="submitted-report-item">
                <div><strong>{{ report.investigation_name || 'Investigation' }}</strong><span>Submitted {{ formatDateTime(report.submitted_at) }}</span><small v-if="report.review" class="review-status">{{ reviewDecisionLabel(report.review.decision) }}</small></div>
                <button class="btn btn-outline btn-sm" type="button" @click="openInvestigationReport(report)"><Eye :size="14" /> View report</button>
              </article>
            </div>
            <p v-else class="report-empty">Submitted technician reports for this visit will appear here.</p>
          </div>
          <div class="card side-card followup-card">
            <div class="side-title"><Activity :size="17" /><h2>After report review</h2></div>
            <p v-if="activeReviewReport"><strong>{{ activeReviewReport.investigation_name || 'Investigation report' }}</strong> · choose the doctor’s decision for this report.</p>
            <p v-else>Select View report to choose a submitted report before recording a decision.</p>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="none" :disabled="!activeReviewReport || savingReview" @click="onReviewDecisionChange('none')" @change="onReviewDecisionChange('none')" /><span><strong>No further treatment decision</strong><small>No additional treatment is recommended now.</small></span></label>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="additional_prescription" :disabled="!activeReviewReport || savingReview" @click="onReviewDecisionChange('additional_prescription')" @change="onReviewDecisionChange('additional_prescription')" /><span><strong>Additional prescription</strong><small>Add medicine after reviewing this report.</small></span></label>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="operation" :disabled="!activeReviewReport || savingReview" @click="onReviewDecisionChange('operation')" @change="onReviewDecisionChange('operation')" /><span><strong>Operation recommendation</strong><small>Record procedure, eye side, and anesthesia.</small></span></label>
            <div v-if="activeReviewReport?.review?.decision === 'additional_prescription'" class="review-actions"><button class="btn btn-outline" type="button" @click="openFollowUpPrescription"><Pill :size="15" /> Open follow-up prescription</button></div>
          </div>
        </aside>
      </section>

      <template v-else>
      <section class="workspace-grid">
        <div class="card workspace-card">
          <div class="section-heading">
            <div class="section-icon cyan"><FlaskConical :size="18" /></div>
            <div><h2>Investigation request</h2><p>Sample test orders and doctor-approved discounts.</p></div>
            <span class="stage-chip">Pending payment</span>
          </div>
          <div class="linked-receipt pending-order-note"><FileText :size="18" /><div><strong>Take this request to the cash counter</strong><span>Payment has not been collected. This document is not a money receipt.</span></div><span class="linked-tag">Not paid</span></div>
          <div class="investigation-preview">
            <label class="field"><span>Investigation</span><select v-model="investigationId"><option value="">Select from investigations</option><option v-for="investigation in investigationOptions" :key="investigation.id" :value="investigation.id">{{ investigation.name }}</option></select></label>
            <label class="field"><span>Price (BDT)</span><input :value="selectedInvestigation ? formatAmount(selectedInvestigation.price) : ''" placeholder="Select an investigation" readonly /></label>
            <label class="field discount-field"><span>Discount (BDT)</span><input v-model="investigationDiscount" type="number" min="0" placeholder="0.00" /></label>
            <button class="btn btn-outline add-investigation" type="button" @click="addInvestigation"><Plus :size="16" /> Add</button>
          </div>
          <div v-if="investigations.length" class="ordered-tests">
            <div v-for="(item, index) in investigations" :key="item.key" class="ordered-test-item">
              <div v-if="editingInvestigationKey === item.key" class="investigation-edit-row">
                <label class="field"><span>Investigation</span><select v-model="investigationEditDraft.investigation_id"><option value="">Select from investigations</option><option v-for="investigation in investigationOptions" :key="investigation.id" :value="investigation.id">{{ investigation.name }}</option></select></label>
                <label class="field"><span>Price (BDT)</span><input :value="selectedEditInvestigation ? formatAmount(selectedEditInvestigation.price) : ''" placeholder="Select an investigation" readonly /></label>
                <label class="field"><span>Discount (BDT)</span><input v-model="investigationEditDraft.discount" type="number" min="0" :max="selectedEditInvestigation?.price || 0" step="0.01" /></label>
                <div class="investigation-edit-actions"><button class="btn btn-outline btn-sm" type="button" @click="cancelEditInvestigation">Cancel</button><button class="btn btn-primary btn-sm" type="button" @click="applyInvestigationEdit(item)">Done</button></div>
              </div>
              <div v-else class="ordered-test">
                <div><strong>{{ item.name }}</strong><span>Fee {{ formatAmount(item.price) }} BDT</span></div>
                <div class="ordered-test-discount"><small>Doctor discount</small><strong>{{ formatAmount(item.discount) }}</strong></div>
                <div class="ordered-test-payable"><small>Payable</small><strong>{{ formatAmount(item.price - item.discount) }}</strong></div>
                <button v-if="item.status === 'pending' && item.is_paid === false" class="btn btn-outline btn-sm edit-investigation" type="button" :disabled="saving" @click="beginEditInvestigation(item)"><Pencil :size="14" /> Edit</button>
                <button v-if="item.status === 'pending' && item.is_paid === false" class="icon-button danger" type="button" aria-label="Remove investigation" :disabled="saving" @click="removeInvestigation(index)"><Trash2 :size="15" /></button>
              </div>
            </div>
          </div>
          <div v-else class="empty-tests">Investigation items will appear here when selected.</div>
          <div class="order-total-row"><span>Amount due at cash counter</span><strong>{{ formatAmount(investigationPayableTotal) }} BDT</strong></div>
        </div>
        <aside class="side-column">
          <div class="card side-card report-list-card investigation-report-summary-card">
            <div class="side-title"><FileCheck2 :size="17" /><h2>Investigation reports</h2></div>
            <button class="btn btn-outline report-table-trigger" type="button" :disabled="!appointment?.consultation?.investigation_reports?.length" @click="investigationReportsModalOpen = true"><Eye :size="16" /><span>View investigation reports</span><strong>({{ appointment?.consultation?.investigation_reports?.length || 0 }})</strong></button>
          </div>
          <div class="card side-card followup-card">
            <div class="side-title"><Activity :size="17" /><h2>After report review</h2></div>
            <p v-if="activeReviewReport"><strong>{{ activeReviewReport.investigation_name || 'Investigation report' }}</strong> · choose the doctor’s decision for this report.</p>
            <p v-else-if="appointment?.consultation?.investigation_reports?.length">The latest submitted report will be selected automatically when you choose a decision.</p>
            <p v-else>Submit an investigation report before recording a decision.</p>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="none" :disabled="!appointment?.consultation?.investigation_reports?.length || savingReview" @click="onInvestigationTabDecisionChange('none')" @change="onInvestigationTabDecisionChange('none')" /><span><strong>No further treatment decision</strong><small>No additional treatment is recommended now.</small></span></label>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="additional_prescription" :disabled="!appointment?.consultation?.investigation_reports?.length || savingReview" @click="onInvestigationTabDecisionChange('additional_prescription')" @change="onInvestigationTabDecisionChange('additional_prescription')" /><span><strong>Additional prescription</strong><small>Add medicine after reviewing this report.</small></span></label>
            <label class="choice-card"><input v-model="reviewForm.decision" type="radio" value="operation" :disabled="!appointment?.consultation?.investigation_reports?.length || savingReview" @click="onInvestigationTabDecisionChange('operation')" @change="onInvestigationTabDecisionChange('operation')" /><span><strong>Operation recommendation</strong><small>Record procedure, eye side, and anesthesia.</small></span></label>
            <div v-if="activeReviewReport?.review?.decision === 'additional_prescription'" class="review-actions"><button class="btn btn-outline" type="button" @click="openFollowUpPrescription"><Pill :size="15" /> Open follow-up prescription</button></div>
          </div>
        </aside>
      </section>
      </template>

      <footer class="workspace-footer">
        <span><span class="draft-dot" :class="{ saved: savedAt }"></span>{{ savedAt ? `Last saved ${savedAt} · save again after edits` : 'Changes are not saved automatically · click Save to persist' }}</span>
        <div><button class="btn btn-outline" type="button" @click="openPrintPreview"><Printer :size="16" /> {{ isInvestigationPage ? 'Print order slip' : 'Print consultation & prescription' }}</button><button class="btn btn-primary" type="button" :disabled="saving" @click="saveCurrentSection"><LoaderCircle v-if="saving" :size="16" class="spin" /><Save v-else :size="16" /> {{ saving ? 'Saving…' : 'Save' }}</button></div>
      </footer>
    </template>
  </div>

  <Teleport to="body">
    <div v-if="noFurtherTreatmentModalOpen || additionalPrescriptionModalOpen" class="review-decision-backdrop" @click.self="closeSimpleDecisionModal">
      <section class="review-decision-modal" :class="{ 'review-prescription-modal': reviewForm.decision === 'additional_prescription' }" role="dialog" aria-modal="true" aria-labelledby="simple-review-decision-title">
        <header v-if="reviewForm.decision === 'additional_prescription'" class="review-prescription-modal-header">
          <div class="review-prescription-header-icon"><Pill :size="22" /></div>
          <div class="review-prescription-header-copy">
            <div class="review-prescription-header-meta"><span class="review-prescription-eyebrow">AFTER REPORT REVIEW</span><span class="review-report-chip"><FlaskConical :size="13" /> {{ activeReviewReport?.investigation_name || 'Investigation report' }}</span></div>
            <h2 id="simple-review-decision-title">Additional prescription <span class="review-prescription-title-count">({{ medicines.length }})</span></h2>
            <p>Continue from the consultation’s latest prescription. Update medicines and add a follow-up note.</p>
          </div>
          <div class="review-prescription-header-actions">
            <button class="btn btn-primary btn-sm review-add-medicine-button" type="button" @click="addMedicine"><Plus :size="15" /> Add medicine</button>
            <button class="icon-button" type="button" aria-label="Close additional prescription" :disabled="savingReview" @click="closeSimpleDecisionModal"><X :size="17" /></button>
          </div>
        </header>
        <header v-else class="review-decision-header">
          <div><h2 id="simple-review-decision-title">No further treatment</h2><p>{{ activeReviewReport?.investigation_name || 'Investigation report' }} · record the follow-up note for this decision.</p></div>
          <button class="icon-button" type="button" aria-label="Close review decision" :disabled="savingReview" @click="closeSimpleDecisionModal"><X :size="17" /></button>
        </header>
        <div class="review-decision-body" :class="{ 'review-prescription-modal-body': reviewForm.decision === 'additional_prescription' }">
          <section v-if="reviewForm.decision === 'additional_prescription'" class="review-prescription-editor" aria-label="Follow-up prescription medicines">
            <div class="review-prescription-list">
              <article v-for="(row, index) in medicines" :key="row.key" class="medicine-row">
                <div class="medicine-row-head review-medicine-card-head"><strong class="review-medicine-card-title">Medicine {{ index + 1 }}</strong><button class="icon-button danger" type="button" :aria-label="`Remove medicine ${index + 1}`" @click="removeMedicine(row.key)"><Trash2 :size="16" /></button></div>
                <div class="medicine-fields">
                  <div class="medicine-primary-fields">
                    <div class="field medicine-name">
                      <span>Medicine <b>*</b></span>
                      <div class="medicine-combobox">
                        <div class="medicine-combobox-control">
                          <Search :size="16" aria-hidden="true" />
                          <input v-model="row.medicineSearch" type="search" role="combobox" aria-autocomplete="list" :aria-label="`Medicine ${index + 1}`" :aria-expanded="row.medicineSearchOpen ? 'true' : 'false'" :disabled="catalogLoading" :placeholder="catalogLoading ? 'Loading medicines…' : medicineOptions.length ? 'Search or select a medicine' : 'No active medicines in catalog'" @focus="openMedicineSearch(row)" @input="filterMedicineSearch(row)" @keydown.enter.prevent="selectFirstMedicine(row)" @keydown.esc="row.medicineSearchOpen = false" @blur="closeMedicineSearch(row)" />
                          <button class="medicine-combobox-toggle" type="button" :disabled="catalogLoading || !medicineOptions.length" :aria-label="row.medicineSearchOpen ? 'Close medicine list' : 'Open medicine list'" @mousedown.prevent @click="toggleMedicineSearch(row)"><ChevronDown :size="16" /></button>
                        </div>
                        <div v-if="row.medicineSearchOpen" class="medicine-combobox-options"><div role="listbox"><div v-if="!filteredMedicineOptions(row).length" class="medicine-combobox-empty">{{ catalogLoading ? 'Loading medicines…' : row.medicineSearch.trim() ? 'No medicines match your search.' : 'Type a medicine name to search.' }}</div><button v-for="medicine in filteredMedicineOptions(row)" :key="medicine.id" class="medicine-combobox-option" type="button" role="option" :aria-selected="Number(row.medicine_id) === Number(medicine.id)" @pointerdown.prevent="selectMedicine(row, medicine)">{{ medicine.name }}</button></div><button v-if="row.medicineSearch.trim() && !filteredMedicineOptions(row).length && !catalogLoading" class="medicine-combobox-create" type="button" @pointerdown.prevent="startMedicineCreate(row)"><Plus :size="15" /> Add “{{ row.medicineSearch.trim() }}” to medicine catalog</button></div>
                      </div>
                    </div>
                    <label class="field"><span>Strength</span><input v-model="row.strength" placeholder="e.g. 0.5%" /></label>
                    <label v-if="showEyeSide(row)" class="field"><span>Eye Side</span><select v-model="row.eye_side"><option value="">Select eye side</option><option>Both eyes</option><option>Right eye</option><option>Left eye</option></select></label>
                    <label class="field"><span>Dose</span><select v-model="row.dose" :disabled="!selectedMedicine(row) || !doseOptionsFor(row).length"><option value="">{{ selectedMedicine(row) ? (doseOptionsFor(row).length ? 'Select dose' : 'No dose options configured') : 'Select a medicine first' }}</option><option v-if="row.dose && !hasDoseOption(row)" :value="row.dose">{{ row.dose }} (current)</option><option v-for="option in doseOptionsFor(row)" :key="option.id" :value="option.dose">{{ option.dose }}</option></select></label>
                    <label class="field"><span>Frequency</span><select v-model="row.frequency" :disabled="!frequencyOptions.length"><option value="">{{ frequencyOptions.length ? 'Select frequency' : 'No frequency options configured' }}</option><option v-if="row.frequency && !frequencyOptions.some((option) => option.frequency === row.frequency)" :value="row.frequency">{{ row.frequency }} (current)</option><option v-for="option in frequencyOptions" :key="option.id" :value="option.frequency">{{ option.frequency }}</option></select></label>
                    <label class="field"><span>Duration</span><select v-model="row.duration" :disabled="!durationOptions.length"><option value="">{{ durationOptions.length ? 'Select duration' : 'No duration options configured' }}</option><option v-if="row.duration && !durationOptions.some((option) => option.duration === row.duration)" :value="row.duration">{{ row.duration }} (current)</option><option v-for="option in durationOptions" :key="option.id" :value="option.duration">{{ option.duration }}</option></select></label>
                    <label v-if="showMealTiming(row)" class="field meal-timing-field"><span>Meal Time</span><select v-model="row.meal_timing" :disabled="!mealTimingOptionsFor(row).length"><option value="">{{ mealTimingOptionsFor(row).length ? 'Select meal timing' : 'No meal timing options configured' }}</option><option v-for="option in mealTimingOptionsFor(row)" :key="option.id" :value="option.meal_timing">{{ mealTimingOptionLabel(option.meal_timing) }}</option></select></label>
                  </div>
                  <div class="medicine-secondary-fields"><label class="field"><span>Route</span><input v-model="row.route" placeholder="e.g. Ophthalmic, oral" /></label><label class="field medicine-instructions"><span>Instructions</span><input v-model="row.instructions" placeholder="Enter instructions" /></label></div>
                </div>
              </article>
            </div>
          </section>
          <section class="review-follow-up-note-panel">
            <div class="review-note-heading"><span class="review-note-icon"><FileText :size="16" /></span><div><strong>Follow-up note</strong><small>Optional details to include with this decision</small></div><span class="review-note-optional">OPTIONAL</span></div>
            <label class="field"><textarea id="review-decision-follow-up-note" v-model="reviewForm.follow_up_note" rows="3" maxlength="10000" placeholder="Add follow-up instructions or clinical context…" :disabled="savingReview" aria-label="Follow-up note"></textarea></label>
          </section>
          <p v-if="reviewSaveError" class="field-error" role="alert">{{ reviewSaveError }}</p>
        </div>
        <footer class="review-decision-footer">
          <button class="btn btn-outline" type="button" :disabled="savingReview" @click="closeSimpleDecisionModal">Cancel</button>
          <button class="btn btn-primary" type="button" :disabled="!activeReviewReport || savingReview" @click="saveInvestigationReview"><LoaderCircle v-if="savingReview" :size="15" class="spin" /><Save v-else :size="15" /> {{ savingReview ? 'Saving…' : (reviewForm.decision === 'additional_prescription' ? 'Save decision & continue' : 'Save decision') }}</button>
        </footer>
      </section>
    </div>
    <div v-if="operationDecisionModalOpen" class="review-decision-backdrop" @click.self="closeOperationDecisionModal">
      <section class="review-decision-modal" role="dialog" aria-modal="true" aria-labelledby="operation-decision-title">
        <header class="review-decision-header">
          <div><h2 id="operation-decision-title">Operation recommendation</h2><p>{{ activeReviewReport?.investigation_name || 'Investigation report' }} · record the recommended procedure and follow-up.</p></div>
          <button class="icon-button" type="button" aria-label="Close operation recommendation" :disabled="savingReview" @click="closeOperationDecisionModal"><X :size="17" /></button>
        </header>
        <div class="review-decision-body">
          <label class="field"><span>Recommended procedure <b class="required-mark">*</b></span><select id="review-operation-procedure" v-model="reviewForm.operation_procedure" :disabled="savingReview" :aria-invalid="Boolean(reviewValidationErrors.operation_procedure)" :aria-describedby="reviewValidationErrors.operation_procedure ? 'review-operation-procedure-error' : undefined"><option value="">Select surgery advice</option><option v-if="reviewForm.operation_procedure && !surgeryOptions.some((option) => option.value === reviewForm.operation_procedure)" :value="reviewForm.operation_procedure">{{ reviewForm.operation_procedure }} (current)</option><option v-for="option in surgeryOptions" :key="option.id" :value="option.value">{{ option.value }}</option></select><small v-if="reviewValidationErrors.operation_procedure" id="review-operation-procedure-error" class="field-error" role="alert">{{ reviewValidationErrors.operation_procedure }}</small></label>
          <label class="field"><span>Operation eye <b class="required-mark">*</b></span><select id="review-operation-eye" v-model="reviewForm.operation_eye_side" :disabled="savingReview" :aria-invalid="Boolean(reviewValidationErrors.operation_eye_side)" :aria-describedby="reviewValidationErrors.operation_eye_side ? 'review-operation-eye-error' : undefined"><option value="">Select eye</option><option v-for="option in surgeryEyeSideOptions" :key="option.id" :value="option.value">{{ eyeSideLabel(option.value) }}</option></select><small v-if="reviewValidationErrors.operation_eye_side" id="review-operation-eye-error" class="field-error" role="alert">{{ reviewValidationErrors.operation_eye_side }}</small></label>
          <label class="field"><span>Anesthesia</span><select id="review-operation-anesthesia" v-model="reviewForm.operation_anesthesia" :disabled="savingReview"><option value="">Not specified</option><option v-for="option in anesthesiaOptions" :key="option.id" :value="option.value">{{ option.value }}</option></select></label>
          <label class="field"><span>Follow-up note</span><textarea id="review-operation-follow-up-note" v-model="reviewForm.follow_up_note" rows="4" maxlength="10000" placeholder="Optional note for report review" :disabled="savingReview"></textarea></label>
          <p v-if="reviewSaveError" class="field-error" role="alert">{{ reviewSaveError }}</p>
        </div>
        <footer class="review-decision-footer">
          <button class="btn btn-outline" type="button" :disabled="savingReview" @click="closeOperationDecisionModal">Cancel</button>
          <button class="btn btn-primary" type="button" :disabled="!activeReviewReport || savingReview" @click="saveInvestigationReview"><LoaderCircle v-if="savingReview" :size="15" class="spin" /><Save v-else :size="15" /> {{ savingReview ? 'Saving…' : 'Save decision' }}</button>
        </footer>
      </section>
    </div>
    <div v-if="medicineCreateOpen" class="medicine-create-backdrop" @click.self="closeMedicineCreate">
      <section class="medicine-create-modal" role="dialog" aria-modal="true" aria-labelledby="medicine-create-title">
        <header class="medicine-create-header">
          <div><h2 id="medicine-create-title">Add medicine to catalog</h2><p>Save it to the medicine catalog and use it in this prescription.</p></div>
          <button class="icon-button" type="button" aria-label="Close" :disabled="medicineCreateSaving" @click="closeMedicineCreate"><X :size="17" /></button>
        </header>
        <form class="medicine-create-form" @submit.prevent="createMedicineFromPrescription">
          <div class="medicine-create-fields">
            <label class="field">
              <span>Medicine name <b>*</b></span>
              <input id="new-medicine-name" v-model="newMedicineForm.name" required maxlength="255" :aria-invalid="medicineCreateErrors.name ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.name ? 'new-medicine-name-error' : undefined" />
              <small v-if="medicineCreateErrors.name" id="new-medicine-name-error" class="medicine-create-error">{{ medicineCreateErrors.name }}</small>
            </label>
            <label class="field"><span>Generic name</span><input id="new-medicine-generic" v-model="newMedicineForm.generic_name" maxlength="255" :aria-invalid="medicineCreateErrors.generic_name ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.generic_name ? 'new-medicine-generic-error' : undefined" /><small v-if="medicineCreateErrors.generic_name" id="new-medicine-generic-error" class="medicine-create-error">{{ medicineCreateErrors.generic_name }}</small></label>
            <label class="field"><span>Brand name</span><input id="new-medicine-brand" v-model="newMedicineForm.brand_name" maxlength="255" :aria-invalid="medicineCreateErrors.brand_name ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.brand_name ? 'new-medicine-brand-error' : undefined" /><small v-if="medicineCreateErrors.brand_name" id="new-medicine-brand-error" class="medicine-create-error">{{ medicineCreateErrors.brand_name }}</small></label>
            <label class="field"><span>Strength</span><input id="new-medicine-strength" v-model="newMedicineForm.strength" maxlength="100" placeholder="e.g. 0.5% or 250 mg" :aria-invalid="medicineCreateErrors.strength ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.strength ? 'new-medicine-strength-error' : undefined" /><small v-if="medicineCreateErrors.strength" id="new-medicine-strength-error" class="medicine-create-error">{{ medicineCreateErrors.strength }}</small></label>
            <label class="field">
              <span>Dosage form <b>*</b></span>
              <select id="new-medicine-dosage-form" v-model="newMedicineForm.dosage_form" required :aria-invalid="medicineCreateErrors.dosage_form ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.dosage_form ? 'new-medicine-dosage-form-error' : undefined">
                <option value="">Select dosage form</option><option v-for="dosage in dosageOptions" :key="dosage.id" :value="dosage.name">{{ dosage.name }}</option>
              </select>
              <small v-if="medicineCreateErrors.dosage_form" id="new-medicine-dosage-form-error" class="medicine-create-error">{{ medicineCreateErrors.dosage_form }}</small>
            </label>
            <label class="field"><span>Category</span><input id="new-medicine-category" v-model="newMedicineForm.category" maxlength="60" placeholder="e.g. Antibiotic" :aria-invalid="medicineCreateErrors.category ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.category ? 'new-medicine-category-error' : undefined" /><small v-if="medicineCreateErrors.category" id="new-medicine-category-error" class="medicine-create-error">{{ medicineCreateErrors.category }}</small></label>
            <label class="field"><span>Route</span><select id="new-medicine-route" v-model="newMedicineForm.route" :aria-invalid="medicineCreateErrors.route ? 'true' : 'false'" :aria-describedby="medicineCreateErrors.route ? 'new-medicine-route-error' : undefined"><option value="">Select route</option><option>Ophthalmic</option><option>Oral</option><option>Topical</option><option>Other</option></select><small v-if="medicineCreateErrors.route" id="new-medicine-route-error" class="medicine-create-error">{{ medicineCreateErrors.route }}</small></label>
          </div>
          <p v-if="medicineCreateError" class="medicine-create-error-summary" role="alert">{{ medicineCreateError }}</p>
          <footer class="medicine-create-footer">
            <button class="btn btn-outline" type="button" :disabled="medicineCreateSaving" @click="closeMedicineCreate">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="medicineCreateSaving"><LoaderCircle v-if="medicineCreateSaving" :size="16" class="spin" /><Plus v-else :size="16" />{{ medicineCreateSaving ? 'Saving…' : 'Save and select' }}</button>
          </footer>
        </form>
      </section>
    </div>
    <div v-if="printPreviewOpen" class="print-preview-root">
      <div class="print-preview-backdrop" @click.self="printPreviewOpen = false">
        <section class="print-preview-sheet" role="dialog" aria-modal="true" :aria-label="isInvestigationPage ? 'Investigation print preview' : 'Consultation and prescription print preview'">
          <div class="print-preview-actions">
            <span>Print preview · Sample only</span>
            <div>
              <button class="btn btn-outline" type="button" @click="printPreviewOpen = false">Close preview</button>
              <button class="btn btn-primary" type="button" @click="printDocument"><Printer :size="16" /> Print</button>
            </div>
          </div>

          <article class="print-document" :class="{ 'investigation-print-document': isInvestigationPage }">
            <header v-if="!isInvestigationPage" class="prescription-letterhead" :style="{ '--header-accent': printHeaderSetting?.accent_color || '#7c8795' }">
              <div class="letterhead-doctor-bn">
                <h1 v-if="headerText('left_title_bn', 'ডাঃ হরিশংকর দাশ')">{{ headerText('left_title_bn', 'ডাঃ হরিশংকর দাশ') }}</h1>
                <strong v-if="headerText('left_subtitle_bn', '(চক্ষু বিশেষজ্ঞ ও সার্জন)')">{{ headerText('left_subtitle_bn', '(চক্ষু বিশেষজ্ঞ ও সার্জন)') }}</strong>
                <span v-for="(line, index) in headerLines('left_details_bn', ['এম.বি.বি.এস (ঢাকা), ডি.ও.এম.এস (ভিয়েনা)', 'এম.এ.এম.এস (ভিয়েনা), জি.ডি.এম (বিএমজে, ইউকে)', 'ফ্যাকো সার্জারীতে বিশেষ প্রশিক্ষণপ্রাপ্ত', 'আহমেদাবাদ, ভারত'])" :key="'left-' + index">{{ line }}</span>
                <b v-if="headerText('contact_phone', '০১৩০১-২০৬৪৮১')">সিরিয়াল: {{ headerText('contact_phone', '০১৩০১-২০৬৪৮১') }}</b>
              </div>
              <div class="letterhead-hospital-bn">
                <h2 v-if="headerText('center_title_bn', 'পারামিতা চক্ষু হাসপাতাল (প্রাঃ)')">{{ headerText('center_title_bn', 'পারামিতা চক্ষু হাসপাতাল (প্রাঃ)') }}</h2>
                <span v-if="headerText('center_subtitle_bn', '(সরকার অনুমোদিত)')">{{ headerText('center_subtitle_bn', '(সরকার অনুমোদিত)') }}</span>
                <span v-if="headerText('registration_no', 'রেজিঃ নং- ৮০৬')">{{ headerText('registration_no', 'রেজিঃ নং- ৮০৬') }}</span>
                <span v-if="headerText('address_bn', '৩২৫, চরপাড়া, ময়মনসিংহ।')">{{ headerText('address_bn', '৩২৫, চরপাড়া, ময়মনসিংহ।') }}</span>
                <strong v-if="headerLines('opening_hours_bn', ['রোগী দেখার সময়']).length">{{ headerLines('opening_hours_bn', ['রোগী দেখার সময়'])[0] }}</strong>
                <span v-for="(line, index) in headerLines('opening_hours_bn', ['রোগী দেখার সময়', 'বিকাল ৩.৩০ মিঃ হতে রাত ৮টা পর্যন্ত', 'শুক্রবার বেলা ১০টা হতে বিকাল ৩টা পর্যন্ত']).slice(1)" :key="'hours-' + index">{{ line }}</span>
              </div>
              <div class="letterhead-doctor-en">
                <h2 v-if="headerText('right_title_en', 'DR. HARI SANKAR DAS')">{{ headerText('right_title_en', 'DR. HARI SANKAR DAS') }}</h2>
                <strong v-if="headerText('right_subtitle_en', '(Eye Specialist)')">{{ headerText('right_subtitle_en', '(Eye Specialist)') }}</strong>
                <span v-for="(line, index) in headerLines('right_details_en', ['M.B.B.S (Dhaka), D.O.M.S (Vienna)', 'M.A.M.S (Vienna), G.D.M (BMJ, UK)', 'SPECIALLY TRAINED IN PHACO SURGERY', 'Ahmedabad, India'])" :key="'right-' + index">{{ line }}</span>
                <b v-if="headerText('contact_phone', '01301-206481')">Serial: {{ headerText('contact_phone', '01301-206481') }}</b>
                <span v-if="headerText('email', 'sankarh20@gmail.com')">E-mail: {{ headerText('email', 'sankarh20@gmail.com') }}</span>
              </div>
            </header>
            <header v-else class="investigation-letterhead" :style="{ '--header-accent': printHeaderSetting?.accent_color || '#4e7d62' }">
              <div class="investigation-letterhead-logo">
                <img v-if="printHeaderSetting?.logo_path" :src="printHeaderSetting.logo_path" alt="Hospital logo" />
                <Eye v-else :size="34" />
              </div>
              <div class="investigation-letterhead-center">
                <h1 v-if="headerText('center_title_en', 'PARAMITA EYE HOSPITAL (PVT.)')">{{ headerText('center_title_en', 'PARAMITA EYE HOSPITAL (PVT.)') }}</h1>
                <h1 v-if="headerText('center_title_bn', '')" class="investigation-hospital-title-bn">{{ headerText('center_title_bn', '') }}</h1>
                <strong v-if="headerText('center_subtitle_bn', 'GOVT. RECOGNISED')">{{ headerText('center_subtitle_bn', 'GOVT. RECOGNISED') }}</strong>
                <span v-if="headerText('registration_no', 'Reg. No. 406')">{{ headerText('registration_no', 'Reg. No. 406') }}</span>
                <b v-if="headerText('address_bn', 'CHARPARA, MYMENSINGH.')">{{ headerText('address_bn', 'CHARPARA, MYMENSINGH.') }}</b>
              </div>
              <div class="investigation-letterhead-contact">
                <span>{{ printHeaderSetting ? (printHeaderSetting.contact_phone ? 'Contact:' : '') : 'Contact:' }}</span>
                <strong v-if="headerText('contact_phone', '01301-206481')">{{ headerText('contact_phone', '01301-206481') }}</strong>
                <small>PREVIEW COPY</small>
              </div>
            </header>

            <section v-if="!isInvestigationPage" class="prescription-patient-strip consultation-patient-strip" aria-label="Patient details">
              <div><span>Name:</span><strong>{{ appointment?.name || '—' }}</strong></div>
              <div><span>Phone:</span><strong>{{ appointment?.phone || '—' }}</strong></div>
              <div><span>Age:</span><strong>{{ appointment?.age || '—' }} yrs<span v-if="appointment?.gender"> · {{ appointment.gender }}</span></strong></div>
              <div><span>Date:</span><strong>{{ formatDate(appointment?.date) }}</strong></div>
            </section>
            <section v-else class="prescription-patient-strip investigation-patient-strip" aria-label="Patient details">
              <div><span>Name:</span><strong>{{ appointment?.name || '—' }}</strong></div>
              <div><span>Phone:</span><strong>{{ appointment?.phone || '—' }}</strong></div>
              <div><span>Age:</span><strong>{{ appointment?.age || '—' }} yrs<span v-if="appointment?.gender"> · {{ appointment.gender }}</span></strong></div>
              <div><span>Date:</span><strong>{{ formatDate(appointment?.date) }}</strong></div>
            </section>

            <template v-if="!isInvestigationPage">
            <section class="print-section">
              <h3>Consultation (পরামর্শ)</h3>
              <div class="print-detail-grid">
                <div class="print-detail wide"><span>Chief complaint (প্রধান অভিযোগ)</span><p class="chief-complaint-print">{{ chiefComplaintText || '—' }}</p></div>
                <div class="print-detail"><span>Affected eye (আক্রান্ত চোখ)</span><p>{{ notes.eye === 'Both' ? 'Both eyes' : notes.eye }}</p></div>
                <div class="print-detail"><span>Visual acuity (দৃষ্টিশক্তি)</span><p>{{ visualAcuityReadingText || '—' }}</p></div>
                <div v-if="hasPrintableValue(visualAcuity.additional)" class="print-detail wide"><span>Correction / extra note</span><p>{{ visualAcuity.additional.trim() }}</p></div>
                <div v-if="hasPrintableValue(notes.examination)" class="print-detail"><span>Examination findings (পরীক্ষার পর্যবেক্ষণ)</span><p>{{ notes.examination.trim() }}</p></div>
                <div v-if="hasPrintableValue(notes.assessment)" class="print-detail"><span>Assessment / diagnosis (মূল্যায়ন / রোগ নির্ণয়)</span><p>{{ notes.assessment.trim() }}</p></div>
              </div>
            </section>

            <section class="print-section">
              <h3>Prescription <small>{{ prescriptionStage === 'follow_up' ? 'After report review' : 'Initial' }}</small></h3>
              <table class="print-table">
                <thead><tr><th>#</th><th>Medicine</th><th>মাত্রা / চোখ</th><th>ব্যবহারের সময়</th><th>মেয়াদ</th><th>খাবারের সময়</th></tr></thead>
                <tbody>
                  <template v-for="(row, index) in medicines" :key="row.key">
                    <tr>
                      <td>{{ index + 1 }}</td><td>{{ medicineName(row.medicine_id) || '—' }}</td>
                      <td>{{ formatBanglaDose(row.dose) || '—' }}<br /><small>{{ [formatBanglaRoute(row.route), formatBanglaEyeSide(row.eye_side)].filter(Boolean).join(' · ') || '—' }}</small></td>
                      <td>{{ formatBanglaFrequency(row.frequency) || '—' }}</td><td>{{ formatBanglaDuration(row.duration) || '—' }}</td><td>{{ formatBanglaMealTiming(row.meal_timing) || '—' }}</td>
                    </tr>
                    <tr v-if="row.instructions" class="print-instruction-row">
                      <td colspan="6"><strong>নির্দেশনা:</strong> {{ formatBanglaInstruction(row.instructions) }}</td>
                    </tr>
                  </template>
                  <tr v-if="!medicines.length"><td colspan="6">No medicines listed.</td></tr>
                </tbody>
              </table>
            </section>

            <section v-if="prescriptionAdvice || nextVisitAdvice || hasPrintableValue(notes.plan)" class="print-section">
              <div class="print-detail-grid">
                <div v-if="prescriptionAdvice" class="print-detail"><span>Advice</span><p>{{ prescriptionAdvice }}</p></div>
                <div v-if="nextVisitAdvice" class="print-detail"><span>Next Visit</span><p>{{ nextVisitAdvice }}</p></div>
                <div v-if="hasPrintableValue(notes.plan)" class="print-detail wide"><span>Additional notes (অতিরিক্ত নোট)</span><p>{{ notes.plan.trim() }}</p></div>
              </div>
            </section>

            <footer class="print-document-footer">
              <div><span>Doctor’s signature</span><i></i></div>
              <div><span>Patient / guardian signature</span><i></i></div>
              <p>Preview copy — save the clinical record before using it for patient care.</p>
            </footer>
            </template>

            <template v-else>
              <section class="print-order-status">
                <div><span>Payment status</span><strong>Pending payment</strong></div>
                <div><span>Ordering doctor</span><strong>{{ appointment?.doctor?.name || appointment?.doctor_name || '—' }}</strong></div>
              </section>
              <section v-if="followupPlan === 'operation' && (operationProcedure || operationEyeSide)" class="print-order-status operation-recommendation">
                <div><span>Operation recommendation</span><strong>{{ operationProcedure || '—' }}</strong></div>
                <div><span>Eye</span><strong>{{ operationEyeSide || '—' }}</strong></div>
              </section>
              <section class="print-section">
                <h3>Requested investigations</h3>
                <table class="print-table investigation-print-table">
                  <thead><tr><th>#</th><th>Investigation</th><th>Fee (BDT)</th><th>Discount (BDT)</th><th>Payable (BDT)</th></tr></thead>
                  <tbody>
                    <tr v-for="(item, index) in investigations" :key="item.key">
                      <td>{{ index + 1 }}</td><td>{{ item.name }}</td><td>{{ formatAmount(item.price) }}</td><td>{{ formatAmount(item.discount) }}</td><td>{{ formatAmount(item.price - item.discount) }}</td>
                    </tr>
                    <tr v-if="!investigations.length"><td colspan="5">No investigations listed.</td></tr>
                  </tbody>
                  <tfoot v-if="investigations.length">
                    <tr><th colspan="2">Totals</th><th>{{ formatAmount(investigationFeeTotal) }}</th><th>{{ formatAmount(investigationDiscountTotal) }}</th><th>{{ formatAmount(investigationPayableTotal) }}</th></tr>
                  </tfoot>
                </table>
              </section>
              <div class="print-payment-instruction"><strong>Take this slip to the cash counter for payment.</strong><span>This is an investigation request only. It is not a money receipt and payment has not been collected. {{ savedAt ? '' : 'Save this order before taking it to the counter.' }}</span></div>
              <footer class="print-document-footer investigation-slip-footer">
                <div><span>Ordering doctor’s signature</span><i></i></div>
                <p>Preview copy — save this order before taking it to the counter; payment is still pending.</p>
              </footer>
            </template>
          </article>
        </section>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="investigationReportsModalOpen" class="investigation-report-backdrop" @click.self="investigationReportsModalOpen = false">
      <section class="investigation-report-table-dialog card" role="dialog" aria-modal="true" aria-labelledby="investigation-reports-table-title">
        <header class="investigation-report-header">
          <div><h2 id="investigation-reports-table-title">Investigation reports ({{ appointment?.consultation?.investigation_reports?.length || 0 }})</h2><p>Submitted findings and impressions for this visit.</p></div>
          <button class="icon-btn" type="button" aria-label="Close investigation reports" @click="investigationReportsModalOpen = false"><X :size="18" /></button>
        </header>
        <div class="investigation-reports-table-wrap">
          <table class="investigation-reports-table">
            <thead><tr><th>Investigation name</th><th>Findings</th><th>Impression</th></tr></thead>
            <tbody>
              <tr v-for="report in (appointment?.consultation?.investigation_reports || [])" :key="report.id">
                <th scope="row">{{ report.investigation_name || 'Investigation' }}</th>
                <td>{{ report.findings || 'No findings entered.' }}</td>
                <td>{{ report.impression || 'No impression entered.' }}</td>
              </tr>
              <tr v-if="!appointment?.consultation?.investigation_reports?.length"><td colspan="3" class="investigation-reports-empty">No investigation reports have been submitted for this visit.</td></tr>
            </tbody>
          </table>
        </div>
        <footer class="investigation-report-footer"><button class="btn btn-outline" type="button" @click="investigationReportsModalOpen = false">Close</button></footer>
      </section>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="selectedInvestigationReport" class="investigation-report-backdrop" @click.self="selectedInvestigationReport = null">
      <section class="investigation-report-dialog card" role="dialog" aria-modal="true" aria-labelledby="investigation-report-title">
        <header class="investigation-report-header">
          <div><h2 id="investigation-report-title">{{ selectedInvestigationReport.investigation_name || 'Investigation report' }}</h2><p>Submitted by {{ selectedInvestigationReport.technician_name || 'Technician' }} · {{ formatDateTime(selectedInvestigationReport.submitted_at) }}</p></div>
          <button class="icon-btn" type="button" aria-label="Close report" @click="selectedInvestigationReport = null"><X :size="18" /></button>
        </header>
        <div class="investigation-report-body">
          <section><h3>Findings</h3><p>{{ selectedInvestigationReport.findings || 'No findings entered.' }}</p></section>
          <section><h3>Impression</h3><p>{{ selectedInvestigationReport.impression || 'No impression entered.' }}</p></section>
          <p v-if="selectedInvestigationReport.performed_at" class="report-performed-at">Investigation performed: {{ formatDateTime(selectedInvestigationReport.performed_at) }}</p>
        </div>
        <footer class="investigation-report-footer"><button class="btn btn-outline" type="button" @click="selectedInvestigationReport = null">Close</button></footer>
      </section>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="acuityOptionEyeSide" class="acuity-option-backdrop" @click.self="closeAcuityOptionModal">
      <section class="acuity-option-dialog card" role="dialog" aria-modal="true" aria-labelledby="acuity-option-dialog-title">
        <header class="acuity-option-dialog-head">
          <div><h2 id="acuity-option-dialog-title">Create Visual Acuity Option</h2><p>Add a value to the selected eye dropdown.</p></div>
          <button class="icon-btn" type="button" aria-label="Close dialog" :disabled="acuityOptionSaving" @click="closeAcuityOptionModal"><X :size="18" /></button>
        </header>
        <form @submit.prevent="createAcuityOption">
          <div class="acuity-option-dialog-body">
            <div class="field">
              <label for="acuity-option-eye-side">Select Eye <span class="required">*</span></label>
              <select id="acuity-option-eye-side" v-model="acuityOptionEyeSide" class="input" required :disabled="acuityOptionSaving">
                <option value="left_eye">Left Eye</option>
                <option value="right_eye">Right Eye</option>
              </select>
            </div>
            <div class="field">
              <label for="acuity-option-value">Value <span class="required">*</span></label>
              <input id="acuity-option-value" v-model.trim="acuityOptionValue" class="input" :class="{ 'input-invalid': acuityOptionFieldError }" type="text" maxlength="30" required :disabled="acuityOptionSaving" :aria-invalid="Boolean(acuityOptionFieldError)" :aria-describedby="acuityOptionFieldError ? 'acuity-option-value-error' : undefined" />
              <small v-if="acuityOptionFieldError" id="acuity-option-value-error" class="field-error" role="alert">{{ acuityOptionFieldError }}</small>
              <small v-else-if="acuityOptionError" class="field-error" role="alert">{{ acuityOptionError }}</small>
            </div>
          </div>
          <footer class="acuity-option-dialog-actions">
            <button class="btn btn-outline" type="button" :disabled="acuityOptionSaving" @click="closeAcuityOptionModal">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="acuityOptionSaving">{{ acuityOptionSaving ? 'Saving...' : 'Create Option' }}</button>
          </footer>
        </form>
      </section>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="complaintCreateOpen" class="complaint-create-backdrop" @click.self="closeComplaintCreateModal">
      <section class="complaint-create-dialog card" role="dialog" aria-modal="true" aria-labelledby="complaint-create-title">
        <header class="complaint-create-header">
          <div><h2 id="complaint-create-title">Create Complaint</h2><p>Add a complaint option to the consultation catalog.</p></div>
          <button class="icon-btn" type="button" aria-label="Close dialog" :disabled="complaintCreateSaving" @click="closeComplaintCreateModal"><X :size="18" /></button>
        </header>
        <form @submit.prevent="createComplaint">
          <div class="complaint-create-body">
            <div class="field">
              <label for="doctor-complaint-name">Complaint name <span class="required">*</span></label>
              <input id="doctor-complaint-name" v-model.trim="complaintCreateForm.name" class="input" :class="{ 'input-invalid': complaintCreateErrors.name }" type="text" maxlength="255" required :disabled="complaintCreateSaving" :aria-invalid="Boolean(complaintCreateErrors.name)" :aria-describedby="complaintCreateErrors.name ? 'doctor-complaint-name-error' : undefined" />
              <small v-if="complaintCreateErrors.name" id="doctor-complaint-name-error" class="field-error" role="alert">{{ complaintCreateErrors.name }}</small>
            </div>
            <div class="field">
              <label for="doctor-complaint-description">Description</label>
              <textarea id="doctor-complaint-description" v-model.trim="complaintCreateForm.description" class="input" :class="{ 'input-invalid': complaintCreateErrors.description }" rows="3" maxlength="5000" :disabled="complaintCreateSaving" :aria-invalid="Boolean(complaintCreateErrors.description)" :aria-describedby="complaintCreateErrors.description ? 'doctor-complaint-description-error' : undefined"></textarea>
              <small v-if="complaintCreateErrors.description" id="doctor-complaint-description-error" class="field-error" role="alert">{{ complaintCreateErrors.description }}</small>
            </div>
            <div class="field">
              <label for="doctor-complaint-order">Display order</label>
              <input id="doctor-complaint-order" v-model.number="complaintCreateForm.sort_order" class="input" :class="{ 'input-invalid': complaintCreateErrors.sort_order }" type="number" min="0" max="65535" :disabled="complaintCreateSaving" :aria-invalid="Boolean(complaintCreateErrors.sort_order)" :aria-describedby="complaintCreateErrors.sort_order ? 'doctor-complaint-order-error' : undefined" />
              <small v-if="complaintCreateErrors.sort_order" id="doctor-complaint-order-error" class="field-error" role="alert">{{ complaintCreateErrors.sort_order }}</small>
            </div>
            <p v-if="complaintCreateError" class="complaint-create-error" role="alert">{{ complaintCreateError }}</p>
          </div>
          <footer class="complaint-create-footer">
            <button class="btn btn-outline" type="button" :disabled="complaintCreateSaving" @click="closeComplaintCreateModal">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="complaintCreateSaving">{{ complaintCreateSaving ? 'Saving...' : 'Create Complaint' }}</button>
          </footer>
        </form>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Activity, ArrowLeft, ChevronDown, Eye, FileCheck2, FilePlus2, FileText, FlaskConical, LoaderCircle, Pencil, Pill, Plus, Printer, Save, Search, Stethoscope, Trash2, UserRound, X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import api from '../api/axios'

const route = useRoute()
const router = useRouter()
const appointment = ref(null)
const selectedInvestigationReport = ref(null)
const investigationReportsModalOpen = ref(false)
const activeReviewReport = ref(null)
const reviewForm = ref({ decision: '', follow_up_note: '', operation_procedure: '', operation_eye_side: '', operation_anesthesia: '' })
const reviewValidationErrors = ref({})
const reviewSaveError = ref('')
const savingReview = ref(false)
const operationDecisionModalOpen = ref(false)
const noFurtherTreatmentModalOpen = ref(false)
const additionalPrescriptionModalOpen = ref(false)
const additionalPrescriptionDraftReportId = ref(null)
const followUpReviewId = ref(Number(route.query.investigation_report_review_id) || null)
const loading = ref(false)
const patientHistoryOpen = ref(false)
const expandedPreviousVisits = ref(new Set())
const previousVisits = computed(() => appointment.value?.patient_history?.visits || [])
const starting = ref(false)
const errorMessage = ref('')
const printPreviewOpen = ref(false)
const printHeaderSetting = ref(null)
const isInvestigationPage = computed(() => route.name === 'doctor.appointment.investigations')
const activeClinicalTab = ref('consultation')
const notes = ref({ complaint: '', eye: '', examination: '', assessment: '', plan: '' })
const complaintOptions = ref([])
const selectedComplaintIds = ref([])
const complaintSearch = ref('')
const complaintCreateOpen = ref(false)
const complaintCreateSaving = ref(false)
const complaintCreateError = ref('')
const complaintCreateErrors = ref({})
const complaintCreateForm = ref({ name: '', description: '', sort_order: 0 })
const nextComplaintSortOrder = computed(() => complaintOptions.value.reduce((highest, complaint) => Math.max(highest, Number(complaint.sort_order) || 0), -1) + 1)
const selectedComplaints = computed(() => complaintOptions.value.filter((complaint) => selectedComplaintIds.value.includes(Number(complaint.id))))
const filteredComplaintOptions = computed(() => {
  const query = complaintSearch.value.trim().toLowerCase()
  return complaintOptions.value.filter((complaint) => String(complaint.name || '').toLowerCase().includes(query))
})
const chiefComplaintText = computed({
  get() {
    const selectedNames = selectedComplaints.value.map((complaint) => complaint.name)
    const freeLines = notes.value.complaint.split(/\r?\n/).filter((line) => line.trim() && !selectedNames.includes(line.trim()))
    return [...selectedNames, ...freeLines].join('\n')
  },
  set(value) {
    const selectedNames = new Set(selectedComplaints.value.map((complaint) => complaint.name))
    notes.value.complaint = String(value || '').split(/\r?\n/).filter((line) => !selectedNames.has(line.trim())).join('\n').trim()
  },
})
const visualAcuity = ref({ right: '', left: '', additional: '' })
const visualAcuityOptions = ref([])
const rightVisualAcuityOptions = computed(() => visualAcuityOptions.value.filter((option) => option.eye_side === 'right_eye'))
const leftVisualAcuityOptions = computed(() => visualAcuityOptions.value.filter((option) => option.eye_side === 'left_eye'))
const acuityOptionEyeSide = ref('')
const acuityOptionValue = ref('')
const acuityOptionSaving = ref(false)
const acuityOptionError = ref('')
const acuityOptionFieldError = ref('')
const visualAcuityReadingText = computed(() => {
  const right = visualAcuity.value.right
  const left = visualAcuity.value.left
  return [right ? `R ${right}` : '', left ? `L ${left}` : ''].filter(Boolean).join(', ')
})
const visualAcuityText = computed(() => [visualAcuityReadingText.value, visualAcuity.value.additional.trim()].filter(Boolean).join(', '))
const prescriptionAdvice = ref('')
const nextVisitAdvice = ref('')
const medicines = ref([])
const medicineOptions = ref([])
const dosageOptions = ref([])
const prescriptionInstructionOptions = ref([])
const surgeryAdviceOptions = ref([])
const frequencyOptions = computed(() => prescriptionInstructionOptions.value.filter((option) => option.option_type === 'frequency'))
const durationOptions = computed(() => prescriptionInstructionOptions.value.filter((option) => option.option_type === 'duration'))
const mealTimingOptions = computed(() => prescriptionInstructionOptions.value.filter((option) => option.option_type === 'meal_timing'))
const adviceOptions = computed(() => prescriptionInstructionOptions.value.filter((option) => option.option_type === 'advice' && String(option.advice || '').trim()))
const nextVisitOptions = computed(() => prescriptionInstructionOptions.value.filter((option) => option.option_type === 'next_visit' && String(option.next_visit || '').trim()))
const surgeryOptions = computed(() => surgeryAdviceOptions.value.filter((option) => option.option_type === 'surgery_advice'))
const surgeryEyeSideOptions = computed(() => surgeryAdviceOptions.value.filter((option) => option.option_type === 'eye_side'))
const anesthesiaOptions = computed(() => surgeryAdviceOptions.value.filter((option) => option.option_type === 'anesthesia'))
const medicineCreateOpen = ref(false)
const medicineCreateSaving = ref(false)
const medicineCreateError = ref('')
const medicineCreateErrors = ref({})
const medicineCreateRow = ref(null)
const newMedicineForm = ref({ name: '', generic_name: '', brand_name: '', strength: '', dosage_form: '', category: '', route: '' })
const investigationOptions = ref([])
const catalogLoading = ref(false)
const catalogError = ref('')
const prescriptionStage = ref('initial')
const investigationId = ref('')
const investigationDiscount = ref('0')
const investigations = ref([])
const editingInvestigationKey = ref(null)
const investigationEditDraft = ref({ investigation_id: '', discount: 0 })
const selectedInvestigation = computed(() => investigationOptions.value.find((item) => Number(item.id) === Number(investigationId.value)) || null)
const selectedEditInvestigation = computed(() => investigationOptions.value.find((item) => Number(item.id) === Number(investigationEditDraft.value.investigation_id)) || null)
const followupPlan = ref('none')
const followupNote = ref('')
const operationProcedure = ref('')
const operationEyeSide = ref('')
const operationAnesthesia = ref('')
const saving = ref(false)
const savedAt = ref('')
const investigationFeeTotal = computed(() => investigations.value.reduce((total, item) => total + Number(item.price || 0), 0))
const investigationDiscountTotal = computed(() => investigations.value.reduce((total, item) => total + Number(item.discount || 0), 0))
const investigationPayableTotal = computed(() => investigationFeeTotal.value - investigationDiscountTotal.value)
const investigationOrderNumber = computed(() => {
  const year = String(appointment.value?.date || '').slice(0, 4) || '2026'
  const order = appointment.value?.consultation?.investigation_orders?.filter((item) => item.status === 'open').at(-1)
  return order ? `IO-${year}-${String(order.id).padStart(5, '0')}` : `Draft · ${year}-${String(appointment.value?.serial_number || route.params.serialNumber).padStart(4, '0')}`
})

onMounted(() => {
  if (followUpReviewId.value) {
    activeClinicalTab.value = 'prescription'
    prescriptionStage.value = 'follow_up'
  }
  loadAppointment()
  loadClinicalCatalogs()
})

async function openPrintPreview() {
  printHeaderSetting.value = null
  try {
    const documentType = isInvestigationPage.value ? 'investigation' : 'consultation_prescription'
    const response = await api.get('/doctor/print-header-settings/' + documentType)
    printHeaderSetting.value = response.data.data || null
  } catch {
    toast.error('Saved print header could not be loaded. The default heading will be shown.')
  }
  printPreviewOpen.value = true
}

function headerText(field, fallback) {
  if (!printHeaderSetting.value) return fallback
  return String(printHeaderSetting.value[field] || '').trim()
}

function headerLines(field, fallback) {
  if (!printHeaderSetting.value) return fallback
  return Array.isArray(printHeaderSetting.value[field]) ? printHeaderSetting.value[field].filter((line) => String(line || '').trim()) : []
}

function hasPrintableValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

async function loadAppointment() {
  loading.value = true
  errorMessage.value = ''
  try {
    const { data: appointmentResponse } = await api.get(`/doctor/appointments/${route.params.serialNumber}`)
    appointment.value = appointmentResponse.data || appointmentResponse
    expandedPreviousVisits.value = new Set(previousVisits.value.filter((visit) => visit.consultation).map((visit) => String(visit.serial_number)))
    hydrateClinicalData()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'This appointment could not be loaded.'
  } finally {
    loading.value = false
  }
}

function isPreviousVisitExpanded(serialNumber) {
  return expandedPreviousVisits.value.has(String(serialNumber))
}

function hasPreviousVisitDetails(visit) {
  const consultation = visit.consultation
  if (!consultation) return false

  const textFields = [
    consultation.chief_complaint,
    consultation.affected_eye,
    consultation.visual_acuity,
    consultation.operation_procedure,
    consultation.operation_eye_side,
    consultation.operation_anesthesia,
    consultation.examination_findings,
    consultation.assessment,
    consultation.notes,
    consultation.follow_up_plan,
    consultation.follow_up_note,
  ]

  return textFields.some((value) => String(value || '').trim())
    || (consultation.prescriptions || []).some((prescription) => prescription.items?.length)
}

function togglePreviousVisit(serialNumber) {
  const expanded = new Set(expandedPreviousVisits.value)
  const key = String(serialNumber)
  if (expanded.has(key)) expanded.delete(key)
  else expanded.add(key)
  expandedPreviousVisits.value = expanded
}

async function loadClinicalCatalogs() {
  catalogLoading.value = true
  catalogError.value = ''
  try {
    const { data: catalogResponse } = await api.get('/doctor/clinical-catalogs')
    complaintOptions.value = catalogResponse.data?.complaints || []
    visualAcuityOptions.value = catalogResponse.data?.visual_acuity_options || []
    if (appointment.value?.consultation?.visual_acuity) hydrateVisualAcuity(appointment.value.consultation.visual_acuity)
    medicineOptions.value = catalogResponse.data?.medicines || []
    dosageOptions.value = catalogResponse.data?.dosages || []
    prescriptionInstructionOptions.value = catalogResponse.data?.prescription_instruction_options || []
    surgeryAdviceOptions.value = catalogResponse.data?.surgery_advices || []
    investigationOptions.value = catalogResponse.data?.investigations || []
  } catch (error) {
    complaintOptions.value = []
    visualAcuityOptions.value = []
    selectedComplaintIds.value = []
    dosageOptions.value = []
    medicineOptions.value = []
    prescriptionInstructionOptions.value = []
    surgeryAdviceOptions.value = []
    investigationOptions.value = []
    catalogError.value = error.response?.data?.message || 'Clinical catalogs could not be loaded.'
  } finally {
    catalogLoading.value = false
  }
}

function openComplaintCreateModal() {
  complaintCreateErrors.value = {}
  complaintCreateError.value = ''
  complaintCreateForm.value = { name: '', description: '', sort_order: nextComplaintSortOrder.value }
  complaintCreateOpen.value = true
}

function closeComplaintCreateModal() {
  if (!complaintCreateSaving.value) complaintCreateOpen.value = false
}

async function createComplaint() {
  complaintCreateErrors.value = {}
  complaintCreateError.value = ''
  complaintCreateSaving.value = true
  try {
    const response = await api.post('/doctor/complaints', {
      name: complaintCreateForm.value.name,
      description: complaintCreateForm.value.description || null,
      sort_order: complaintCreateForm.value.sort_order,
    })
    const complaint = response.data.data
    complaintOptions.value = [...complaintOptions.value, complaint]
    toggleComplaint(complaint, true)
    complaintSearch.value = ''
    complaintCreateOpen.value = false
    toast.success('Complaint created and selected.')
  } catch (error) {
    const response = error.response?.data
    if (response?.errors) {
      complaintCreateErrors.value = Object.fromEntries(Object.entries(response.errors).map(([key, messages]) => [key, messages[0]]))
    } else {
      complaintCreateError.value = response?.message || 'The complaint could not be saved.'
    }
  } finally {
    complaintCreateSaving.value = false
  }
}

function openAcuityOptionModal(eyeSide) {
  acuityOptionEyeSide.value = eyeSide
  acuityOptionValue.value = ''
  acuityOptionError.value = ''
  acuityOptionFieldError.value = ''
}

function closeAcuityOptionModal() {
  if (acuityOptionSaving.value) return
  acuityOptionEyeSide.value = ''
  acuityOptionValue.value = ''
  acuityOptionError.value = ''
  acuityOptionFieldError.value = ''
}

async function createAcuityOption() {
  acuityOptionError.value = ''
  acuityOptionFieldError.value = ''
  acuityOptionSaving.value = true
  try {
    const response = await api.post('/doctor/visual-acuity-options', {
      eye_side: acuityOptionEyeSide.value,
      value: acuityOptionValue.value,
      sort_order: acuityOptionEyeSide.value === 'right_eye' ? rightVisualAcuityOptions.value.length : leftVisualAcuityOptions.value.length,
      is_active: true,
    })
    const option = response.data.data
    visualAcuityOptions.value = [...visualAcuityOptions.value, option]
    if (option.eye_side === 'right_eye') visualAcuity.value.right = option.value
    else visualAcuity.value.left = option.value
    acuityOptionEyeSide.value = ''
    acuityOptionValue.value = ''
    toast.success('Visual acuity option created successfully.')
  } catch (error) {
    const response = error.response?.data
    acuityOptionFieldError.value = response?.errors?.value?.[0] || ''
    acuityOptionError.value = acuityOptionFieldError.value ? '' : response?.message || 'The visual acuity option could not be saved.'
  } finally {
    acuityOptionSaving.value = false
  }
}

async function startPrescription() {
  starting.value = true
  errorMessage.value = ''
  try {
    const { data } = await api.post(`/doctor/appointments/${route.params.serialNumber}/start-prescription`)
    appointment.value = { ...appointment.value, ...(data.data || data) }
    toast.success('Consultation started.')
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'The consultation could not be started.'
  } finally {
    starting.value = false
  }
}

function createMedicineDraft() {
  return { id: null, key: `new-${Date.now()}-${Math.random()}`, medicine_id: '', medicineSearch: '', medicineSearchOpen: false, strength: '', dose: '', frequency: '', duration: '', meal_timing: '', route: '', eye_side: '', instructions: '' }
}

function openPrescriptionTab() {
  activeClinicalTab.value = 'prescription'
  if (!medicines.value.length) medicines.value = [createMedicineDraft()]
}

function toggleComplaint(complaint, selected) {
  const complaintId = Number(complaint.id)
  const selectedIds = new Set(selectedComplaintIds.value)
  const lines = notes.value.complaint.split(/\r?\n/).filter((line) => line.trim() !== complaint.name)
  notes.value.complaint = lines.join('\n').trim()
  if (selected) selectedIds.add(complaintId)
  else selectedIds.delete(complaintId)
  selectedComplaintIds.value = [...selectedIds]
}

function addMedicine() {
  medicines.value.push(createMedicineDraft())
}

function removeMedicine(key) {
  const remainingMedicines = medicines.value.filter((item) => item.key !== key)
  medicines.value = remainingMedicines.length ? remainingMedicines : [createMedicineDraft()]
}

function addInvestigation() {
  if (!investigationId.value) {
    toast('Select an investigation first.')
    return
  }
  const selectedInvestigation = investigationOptions.value.find((item) => Number(item.id) === Number(investigationId.value))
  if (!selectedInvestigation) return
  if (investigations.value.some((item) => Number(item.investigation_id) === Number(selectedInvestigation.id))) {
    toast('This investigation is already in the order.')
    return
  }
  const discount = Math.max(0, Math.min(Number(investigationDiscount.value) || 0, Number(selectedInvestigation.price)))
  investigations.value.push({ key: `new-${Date.now()}-${Math.random()}`, investigation_id: selectedInvestigation.id, name: selectedInvestigation.name, price: Number(selectedInvestigation.price), discount, id: null, status: 'pending', is_paid: false })
  investigationId.value = ''
  investigationDiscount.value = '0'
  savedAt.value = ''
}

function removeInvestigation(index) {
  investigations.value.splice(index, 1)
  savedAt.value = ''
}

function beginEditInvestigation(item) {
  if (item.status !== 'pending' || item.is_paid !== false || saving.value) return
  editingInvestigationKey.value = item.key
  investigationEditDraft.value = {
    investigation_id: item.investigation_id,
    discount: Number(item.discount) || 0,
  }
}

function cancelEditInvestigation() {
  editingInvestigationKey.value = null
  investigationEditDraft.value = { investigation_id: '', discount: 0 }
}

function applyInvestigationEdit(item) {
  if (item.status !== 'pending' || item.is_paid !== false) {
    toast.error('Only unpaid investigations can be edited.')
    cancelEditInvestigation()
    return
  }
  if (!selectedEditInvestigation.value) {
    toast.error('Select an investigation first.')
    return
  }
  const duplicate = investigations.value.some((row) => row.key !== item.key && Number(row.investigation_id) === Number(selectedEditInvestigation.value.id))
  if (duplicate) {
    toast.error('This investigation is already in the order.')
    return
  }
  const discount = Number(investigationEditDraft.value.discount) || 0
  if (discount < 0 || discount > Number(selectedEditInvestigation.value.price)) {
    toast.error('Discount cannot exceed the investigation fee.')
    return
  }
  Object.assign(item, {
    investigation_id: selectedEditInvestigation.value.id,
    name: selectedEditInvestigation.value.name,
    price: Number(selectedEditInvestigation.value.price),
    discount,
  })
  cancelEditInvestigation()
  savedAt.value = ''
}

function selectedMedicine(row) {
  return medicineOptions.value.find((item) => Number(item.id) === Number(row.medicine_id)) || null
}

function doseOptionsFor(row) {
  const medicine = selectedMedicine(row)
  const dosageFormId = medicine?.dosage_form_id
  const route = String(medicine?.route || '').trim().toLowerCase()
  if (!dosageFormId || !route) return []

  return prescriptionInstructionOptions.value.filter((option) =>
    option.option_type === 'dose'
      && Number(option.dosage_form_id) === Number(dosageFormId)
      && String(option.route || '').trim().toLowerCase() === route,
  )
}

function showMealTiming(row) {
  return String(selectedMedicine(row)?.route || '').trim().toLowerCase() === 'oral'
}

function showEyeSide(row) {
  return String(selectedMedicine(row)?.route || '').trim().toLowerCase() === 'ophthalmic'
}

function mealTimingOptionsFor(row) {
  const dosageFormId = selectedMedicine(row)?.dosage_form_id
  if (!dosageFormId) return []
  return mealTimingOptions.value.filter((option) => Number(option.dosage_form_id) === Number(dosageFormId) && mealTimingOptionLabel(option.meal_timing))
}

function mealTimingOptionLabel(value) {
  const normalized = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
  if (['before meal', 'before food', 'খাবার আগে', 'খাবারের আগে'].includes(normalized)) return 'খাবার আগে'
  if (['after meal', 'after food', 'খাবার পরে', 'খাবারের পরে'].includes(normalized)) return 'খাবার পরে'
  return ''
}

function hasDoseOption(row) {
  return doseOptionsFor(row).some((option) => option.dose === row.dose)
}

function openMedicineSearch(row) {
  row.medicineSearchOpen = true
  if (selectedMedicine(row)) row.medicineSearch = ''
}

function filterMedicineSearch(row) {
  const selected = selectedMedicine(row)
  if (selected && row.medicineSearch.trim() !== selected.name) {
    row.medicine_id = ''
    row.strength = ''
    row.route = ''
  }
  row.medicineSearchOpen = true
}

function filteredMedicineOptions(row) {
  const query = String(row.medicineSearch || '').trim().toLowerCase()
  return medicineOptions.value.filter((medicine) => String(medicine.name || '').toLowerCase().includes(query))
}

function startMedicineCreate(row) {
  medicineCreateRow.value = row
  medicineCreateError.value = ''
  medicineCreateErrors.value = {}
  newMedicineForm.value = {
    name: String(row.medicineSearch || '').trim(),
    generic_name: '',
    brand_name: '',
    strength: '',
    dosage_form: '',
    category: '',
    route: '',
  }
  row.medicineSearchOpen = false
  medicineCreateOpen.value = true
}

function closeMedicineCreate() {
  if (medicineCreateSaving.value) return
  medicineCreateOpen.value = false
  medicineCreateRow.value = null
}

async function createMedicineFromPrescription() {
  medicineCreateSaving.value = true
  medicineCreateError.value = ''
  medicineCreateErrors.value = {}
  try {
    const { data } = await api.post('/doctor/medicines', { ...newMedicineForm.value, is_active: true })
    const medicine = data.data || data
    medicineOptions.value = [...medicineOptions.value.filter((item) => Number(item.id) !== Number(medicine.id)), medicine]
      .sort((first, second) => String(first.name || '').localeCompare(String(second.name || '')))
    if (medicineCreateRow.value) selectMedicine(medicineCreateRow.value, medicine)
    savedAt.value = ''
    medicineCreateOpen.value = false
    medicineCreateRow.value = null
    toast.success('Medicine added to catalog and selected for this prescription.')
  } catch (error) {
    const errors = error.response?.data?.errors || {}
    medicineCreateErrors.value = Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, Array.isArray(messages) ? messages[0] : String(messages)]))
    medicineCreateError.value = Object.keys(errors).length ? '' : error.response?.data?.message || 'The medicine could not be saved. Please try again.'
  } finally {
    medicineCreateSaving.value = false
  }
}

function selectMedicine(row, medicine) {
  row.medicine_id = medicine.id
  row.medicineSearch = medicine.name || ''
  row.medicineSearchOpen = false
  medicineChanged(row)
}

function selectFirstMedicine(row) {
  const first = filteredMedicineOptions(row)[0]
  if (first) selectMedicine(row, first)
}

function closeMedicineSearch(row) {
  window.setTimeout(() => {
    row.medicineSearchOpen = false
    const selected = selectedMedicine(row)
    if (selected && !row.medicineSearch.trim()) row.medicineSearch = selected.name || ''
  }, 120)
}

function toggleMedicineSearch(row) {
  if (row.medicineSearchOpen) {
    row.medicineSearchOpen = false
    return
  }
  openMedicineSearch(row)
}

function medicineChanged(row) {
  const medicine = medicineOptions.value.find((item) => Number(item.id) === Number(row.medicine_id))
  if (!medicine) return
  row.strength = medicine.strength || ''
  row.route = medicine.route || ''
  if (row.dose && !doseOptionsFor(row).some((option) => option.dose === row.dose)) row.dose = ''
  if (!showMealTiming(row)) row.meal_timing = ''
  else if (row.meal_timing && !mealTimingOptionsFor(row).some((option) => option.meal_timing === row.meal_timing)) row.meal_timing = ''
  if (!showEyeSide(row)) row.eye_side = ''
}

function medicineName(id) {
  return medicineOptions.value.find((item) => Number(item.id) === Number(id))?.name
    || medicines.value.find((item) => Number(item.medicine_id) === Number(id))?.medicine_name
    || ''
}

function hydrateClinicalData() {
  const consultation = appointment.value?.consultation
  notes.value = {
    complaint: (consultation?.chief_complaint || '').split(/\r?\n/).filter((line) => !selectedComplaints.value.some((complaint) => complaint.name === line.trim())).join('\n').trim(),
    eye: consultation?.affected_eye || '',
    examination: consultation?.examination_findings || '',
    assessment: consultation?.assessment || '',
    plan: consultation?.notes || '',
  }
  hydrateVisualAcuity(consultation?.visual_acuity || '')
  followupPlan.value = consultation?.follow_up_plan || 'none'
  followupNote.value = consultation?.follow_up_note || ''
  operationProcedure.value = consultation?.operation_procedure || ''
  operationEyeSide.value = consultation?.operation_eye_side || ''
  operationAnesthesia.value = consultation?.operation_anesthesia || ''
  loadPrescriptionStage()
  const order = consultation?.investigation_orders?.filter((item) => item.status === 'open').at(-1)
  investigations.value = (order?.items || []).map((item) => ({
    key: `saved-${item.id}`,
    id: item.id,
    investigation_id: item.investigation_id,
    name: item.name,
    price: Number(item.price),
    discount: Number(item.doctor_discount),
    status: item.status,
    is_paid: item.is_paid === true,
  }))
}

function hydrateVisualAcuity(value) {
  const acuity = { right: '', left: '', additional: '' }
  const source = String(value || '').trim()
  const segments = source.split(/[,;|]|\s+(?=(?:right|left|od|os|r|l)\b)/i)
  let parsedEye = false

  for (const segment of segments) {
    const match = segment.trim().match(/^(right|left|od|os|r|l)\b\s*[:=]?\s*(.+)$/i)
    if (!match) {
      if (segment.trim()) acuity.additional = [acuity.additional, segment.trim()].filter(Boolean).join('; ')
      continue
    }

    parsedEye = true
    const side = ['right', 'od', 'r'].includes(match[1].toLowerCase()) ? 'right' : 'left'
    const reading = match[2].trim()
    const savedEyeSide = side === 'right' ? 'right_eye' : 'left_eye'
    const savedOption = visualAcuityOptions.value.find((option) => option.eye_side === savedEyeSide && option.value.toLowerCase() === reading.toLowerCase())
    acuity[side] = savedOption?.value || reading
  }

  if (!parsedEye && source) acuity.additional = source
  visualAcuity.value = acuity
}

function loadPrescriptionStage() {
  const consultation = appointment.value?.consultation
  const stagePrescriptions = consultation?.prescriptions?.filter((item) => item.stage === prescriptionStage.value) || []
  const linkedPrescription = prescriptionStage.value === 'follow_up' && followUpReviewId.value
    ? stagePrescriptions.find((item) => Number(item.investigation_report_review_id) === Number(followUpReviewId.value))
    : null
  const latestConsultationPrescription = [...(consultation?.prescriptions || [])]
    .sort((left, right) => Number(right.id || 0) - Number(left.id || 0))[0] || null
  const prescription = followUpReviewId.value
    ? linkedPrescription || latestConsultationPrescription
    : stagePrescriptions.filter((item) => !item.investigation_report_review_id).at(-1) || stagePrescriptions.at(-1)
  const copyingLatestPrescription = Boolean(followUpReviewId.value && !linkedPrescription)
  prescriptionAdvice.value = Array.isArray(consultation?.advice) ? consultation.advice.join('\n') : ''
  nextVisitAdvice.value = consultation?.next_visit || ''
  const savedMedicines = (prescription?.items || []).map((item) => ({
    id: copyingLatestPrescription ? null : item.id,
    key: `${copyingLatestPrescription ? 'copy' : 'saved'}-${item.id}`,
    medicine_id: item.medicine_id,
    medicine_name: item.medicine_name,
    medicineSearch: item.medicine_name || '',
    medicineSearchOpen: false,
    strength: item.strength || '',
    dose: item.dose || '',
    frequency: item.frequency || '',
    duration: item.duration || '',
    meal_timing: item.meal_timing || '',
    route: item.route || '',
    eye_side: item.eye_side || '',
    instructions: item.instructions || '',
    quantity: item.quantity,
  }))
  medicines.value = savedMedicines.length ? savedMedicines : [createMedicineDraft()]
}

function isAdviceSelected(option, selectedText = prescriptionAdvice.value, section = 'advice') {
  const advice = String(option?.[section === 'next_visit' ? 'next_visit' : 'advice'] || '').trim()
  return advice !== '' && String(selectedText || '').split(/\r?\n/).some((line) => line.trim() === advice)
}

function toggleAdvice(option, shouldSelect, section = 'advice') {
  const advice = String(option?.[section === 'next_visit' ? 'next_visit' : 'advice'] || '').trim()
  if (!advice) return
  if (section === 'next_visit') {
    nextVisitAdvice.value = shouldSelect ? advice : ''
    return
  }
  const lines = String(prescriptionAdvice.value || '').split(/\r?\n/)
  const alreadySelected = lines.some((line) => line.trim() === advice)
  if (shouldSelect && !alreadySelected) prescriptionAdvice.value = [...lines.filter((line) => line.trim()), advice].join('\n')
  if (!shouldSelect && alreadySelected) prescriptionAdvice.value = lines.filter((line) => line.trim() !== advice).join('\n').trim()
}

async function saveCurrentSection() {
  if (isInvestigationPage.value && editingInvestigationKey.value !== null) {
    toast.error('Finish or cancel the investigation edit before saving.')
    return
  }
  if (isInvestigationPage.value) return saveInvestigationOrder()
  if (activeClinicalTab.value === 'prescription') return savePrescription()
  return saveConsultation()
}

async function saveConsultation() {
  const complaintText = chiefComplaintText.value.trim()
  if (!complaintText) {
    toast.error('Chief complaint is required.')
    return
  }
  await saveSection('consultation', {
    chief_complaint: complaintText,
    affected_eye: notes.value.eye || null,
    visual_acuity: visualAcuityText.value || null,
    examination_findings: notes.value.examination || null,
    assessment: notes.value.assessment || null,
    advice: prescriptionAdvice.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    next_visit: nextVisitAdvice.value || null,
    notes: notes.value.plan || null,
    operation_procedure: operationProcedure.value || null,
    operation_eye_side: operationEyeSide.value || null,
    operation_anesthesia: operationAnesthesia.value || null,
  }, 'Consultation saved.')
}

async function savePrescription() {
  if (!medicines.value.length || medicines.value.some((item) => !item.medicine_id)) {
    toast.error('Add at least one medicine and select it from the catalog.')
    return
  }
  const items = medicines.value.map((item) => ({
    ...(item.id ? { id: item.id } : {}),
    medicine_id: Number(item.medicine_id),
    strength: item.strength || null,
    route: item.route || null,
    dose: item.dose || null,
    frequency: item.frequency || null,
    duration: item.duration || null,
    meal_timing: item.meal_timing || null,
    quantity: item.quantity || null,
    eye_side: item.eye_side || null,
    instructions: item.instructions || null,
  }))
  await saveSection('prescription', {
    stage: prescriptionStage.value,
    ...(prescriptionStage.value === 'follow_up' && followUpReviewId.value ? { investigation_report_review_id: followUpReviewId.value } : {}),
    consultation: consultationPayload(),
    items,
  }, 'Prescription saved.')
}

async function saveInvestigationOrder() {
  const items = investigations.value.map((item) => ({ investigation_id: Number(item.investigation_id), doctor_discount: Number(item.discount) || 0 }))
  const consultation = consultationPayload()
  delete consultation.operation_procedure
  delete consultation.operation_eye_side
  delete consultation.operation_anesthesia
  delete consultation.advice
  delete consultation.next_visit
  await saveSection('investigation-order', {
    items,
    consultation,
  }, 'Investigation order saved. No payment receipt was created.')
}

function activateReviewReport(report) {
  activeReviewReport.value = report
  const review = report.review || {}
  reviewForm.value = {
    decision: review.decision || '',
    follow_up_note: review.follow_up_note || '',
    operation_procedure: review.operation_procedure || '',
    operation_eye_side: review.operation_eye_side || '',
    operation_anesthesia: review.operation_anesthesia || '',
  }
  reviewValidationErrors.value = {}
  reviewSaveError.value = ''
  followUpReviewId.value = review.decision === 'additional_prescription' ? review.id || null : null
}

function openInvestigationReport(report) {
  activateReviewReport(report)
  selectedInvestigationReport.value = report
}

function onInvestigationTabDecisionChange(decision) {
  const reports = appointment.value?.consultation?.investigation_reports || []
  const activeReportIsAvailable = reports.some((report) => Number(report.id) === Number(activeReviewReport.value?.id))
  if (!activeReportIsAvailable) {
    const latestReport = [...reports].sort((left, right) => new Date(right.submitted_at || 0) - new Date(left.submitted_at || 0))[0]
    if (!latestReport) return
    activateReviewReport(latestReport)
  }
  onReviewDecisionChange(decision)
}

function onReviewDecisionChange(decision) {
  reviewForm.value.decision = decision
  reviewSaveError.value = ''
  reviewValidationErrors.value = {}
  operationDecisionModalOpen.value = decision === 'operation'
  noFurtherTreatmentModalOpen.value = decision === 'none'
  additionalPrescriptionModalOpen.value = decision === 'additional_prescription'
  if (decision === 'additional_prescription') prepareAdditionalPrescription()
}

function prepareAdditionalPrescription() {
  const reportId = activeReviewReport.value?.id
  if (!reportId || Number(additionalPrescriptionDraftReportId.value) === Number(reportId)) return
  const latestPrescription = [...(appointment.value?.consultation?.prescriptions || [])]
    .sort((left, right) => Number(right.id || 0) - Number(left.id || 0))[0] || null
  medicines.value = (latestPrescription?.items || []).map((item) => ({
    id: null,
    key: `review-copy-${reportId}-${item.id}`,
    medicine_id: item.medicine_id,
    medicine_name: item.medicine_name || '',
    medicineSearch: item.medicine_name || '',
    medicineSearchOpen: false,
    strength: item.strength || '',
    dose: item.dose || '',
    frequency: item.frequency || '',
    duration: item.duration || '',
    meal_timing: item.meal_timing || '',
    route: item.route || '',
    eye_side: item.eye_side || '',
    instructions: item.instructions || '',
    quantity: item.quantity,
  }))
  if (!medicines.value.length) medicines.value = [createMedicineDraft()]
  additionalPrescriptionDraftReportId.value = reportId
}

function closeSimpleDecisionModal() {
  if (savingReview.value) return
  noFurtherTreatmentModalOpen.value = false
  additionalPrescriptionModalOpen.value = false
}

function closeOperationDecisionModal() {
  if (savingReview.value) return
  operationDecisionModalOpen.value = false
}

function reviewDecisionLabel(decision) {
  return ({
    none: 'Reviewed · no further treatment',
    additional_prescription: 'Reviewed · additional prescription',
    operation: 'Reviewed · operation recommended',
  })[decision] || 'Reviewed'
}

async function saveInvestigationReview() {
  if (!activeReviewReport.value) return
  reviewValidationErrors.value = {}
  reviewSaveError.value = ''
  if (reviewForm.value.decision === 'operation') {
    if (!reviewForm.value.operation_procedure) reviewValidationErrors.value.operation_procedure = 'Select a recommended procedure.'
    if (!reviewForm.value.operation_eye_side) reviewValidationErrors.value.operation_eye_side = 'Select the operation eye.'
    if (Object.keys(reviewValidationErrors.value).length) return
  }

  savingReview.value = true
  try {
    const reportId = activeReviewReport.value.id
    const { data } = await api.put(`/doctor/appointments/${route.params.serialNumber}/investigation-reports/${reportId}/review`, {
      decision: reviewForm.value.decision,
      follow_up_note: reviewForm.value.follow_up_note || null,
      operation_procedure: reviewForm.value.operation_procedure || null,
      operation_eye_side: reviewForm.value.operation_eye_side || null,
      operation_anesthesia: reviewForm.value.operation_anesthesia || null,
    })
    const review = data.data || data
    const updatedReport = { ...activeReviewReport.value, review }
    activeReviewReport.value = updatedReport
    selectedInvestigationReport.value = updatedReport
    const reports = appointment.value?.consultation?.investigation_reports || []
    appointment.value.consultation.investigation_reports = reports.map((report) => Number(report.id) === Number(reportId) ? updatedReport : report)
    followUpReviewId.value = review.decision === 'additional_prescription' ? review.id : null
    operationDecisionModalOpen.value = false
    noFurtherTreatmentModalOpen.value = false
    additionalPrescriptionModalOpen.value = false
    toast.success('Investigation report decision saved.')
    if (review.decision === 'additional_prescription') await openFollowUpPrescription(true)
  } catch (error) {
    const errors = error.response?.data?.errors || {}
    reviewValidationErrors.value = Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, Array.isArray(messages) ? messages[0] : messages]))
    reviewSaveError.value = error.response?.data?.message || 'The investigation report decision could not be saved.'
  } finally {
    savingReview.value = false
  }
}

async function openFollowUpPrescription(preserveDraft = false) {
  const reportId = activeReviewReport.value?.id
  const reviewId = activeReviewReport.value?.review?.id
  if (!reviewId) return
  followUpReviewId.value = reviewId
  await router.push({
    name: 'doctor.appointment',
    params: { serialNumber: route.params.serialNumber },
    query: { investigation_report_review_id: String(reviewId) },
  })

  try {
    const { data } = await api.get(`/doctor/appointments/${route.params.serialNumber}`)
    appointment.value = data.data || data
    const reports = appointment.value?.consultation?.investigation_reports || []
    const refreshedReport = reports.find((report) => Number(report.id) === Number(reportId))
    if (refreshedReport) {
      activeReviewReport.value = refreshedReport
      selectedInvestigationReport.value = refreshedReport
    }
  } catch {
    toast.error('The latest consultation prescription could not be refreshed. The loaded prescription will be shown.')
  }

  activeClinicalTab.value = 'prescription'
  prescriptionStage.value = 'follow_up'
  if (!preserveDraft) loadPrescriptionStage()
}

function consultationPayload() {
  return {
    chief_complaint: chiefComplaintText.value.trim() || null,
    affected_eye: notes.value.eye || null,
    visual_acuity: visualAcuityText.value || null,
    examination_findings: notes.value.examination || null,
    assessment: notes.value.assessment || null,
    advice: prescriptionAdvice.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    next_visit: nextVisitAdvice.value || null,
    notes: notes.value.plan || null,
    operation_procedure: operationProcedure.value || null,
    operation_eye_side: operationEyeSide.value || null,
    operation_anesthesia: operationAnesthesia.value || null,
  }
}

function eyeSideLabel(value) {
  return ({ 'both eye': 'Both eyes', 'right eye': 'Right eye', 'left eye': 'Left eye' })[value] || value || ''
}

async function saveSection(section, payload, successMessage) {
  saving.value = true
  errorMessage.value = ''
  try {
    const { data } = await api.put(`/doctor/appointments/${route.params.serialNumber}/${section}`, payload)
    appointment.value = data.data || data
    hydrateClinicalData()
    savedAt.value = new Intl.DateTimeFormat('en-BD', { hour: 'numeric', minute: '2-digit' }).format(new Date())
    toast.success(successMessage)
  } catch (error) {
    const errors = error.response?.data?.errors
    const firstError = errors ? Object.values(errors).flat()[0] : null
    errorMessage.value = firstError || error.response?.data?.message || 'The clinical record could not be saved.'
    toast.error(errorMessage.value)
  } finally {
    saving.value = false
  }
}

function toBanglaDigits(value) {
  return String(value ?? '').replace(/[0-9]/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)])
}

function formatBanglaDose(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const match = text.match(/^(\d+(?:\.\d+)?)\s*(drops?|ফোঁটা|tablets?|tabs?|capsules?|caps?|ml|millilit(?:er|re)s?|mg|milligrams?|g|grams?|ribbons?|applications?|puffs?|times?)(.*)$/i)
  if (!match) {
    const normalized = text.toLowerCase().replace(/\s+/g, ' ')
    const phrases = {
      'one drop': '১ ফোঁটা',
      'two drops': '২ ফোঁটা',
      'one tablet': '১ ট্যাবলেট',
      'one capsule': '১ ক্যাপসুল',
      'small ribbon': 'অল্প পরিমাণ মলম',
      'thin ribbon': 'পাতলা ফিতা পরিমাণ',
    }
    return phrases[normalized] || (/[\u0980-\u09FF]/.test(text) ? toBanglaDigits(text) : 'বাংলায় মাত্রা লিখুন')
  }
  const unit = match[2].toLowerCase()
  const banglaUnit = /^(drops?|ফোঁটা)$/i.test(unit) ? 'ফোঁটা'
    : /^(tablets?|tabs?)$/i.test(unit) ? 'ট্যাবলেট'
      : /^(capsules?|caps?)$/i.test(unit) ? 'ক্যাপসুল'
        : /^(ml|millilit(?:er|re)s?)$/i.test(unit) ? 'মি.লি.'
          : /^(mg|milligrams?)$/i.test(unit) ? 'মি.গ্রা.'
            : /^(g|grams?)$/i.test(unit) ? 'গ্রাম'
              : /^(ribbons?)$/i.test(unit) ? 'পাতলা ফিতা'
                : /^(applications?)$/i.test(unit) ? 'বার প্রয়োগ'
                  : /^(puffs?)$/i.test(unit) ? 'পাফ'
                    : 'বার'
  const suffix = match[3].trim().toLowerCase()
  const banglaSuffix = suffix === 'in both eyes' || suffix === 'both eyes' ? ' দুই চোখে'
    : suffix === 'in affected eye' || suffix === 'in affected eyes' ? ' আক্রান্ত চোখে'
      : suffix === 'in each eye' ? ' প্রতি চোখে'
        : suffix && /[\u0980-\u09FF]/.test(match[3]) ? ` ${match[3].trim()}`
          : ''
  return `${toBanglaDigits(match[1])} ${banglaUnit}${banglaSuffix}`
}

function formatBanglaFrequency(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const normalized = text.toLowerCase().replace(/\s+/g, ' ').replace(/tim+es?/g, 'times')
  const wordCounts = { once: '১', twice: '২', thrice: '৩' }
  if (wordCounts[normalized] && normalized !== 'once') return `দিনে ${wordCounts[normalized]} বার`
  if (normalized === 'once daily' || normalized === 'once a day') return 'দিনে ১ বার'
  if (normalized === 'twice daily' || normalized === 'twice a day') return 'দিনে ২ বার'
  if (/^(three|3) times? (daily|a day)$/.test(normalized)) return 'দিনে ৩ বার'
  if (/^(four|4) times? (daily|a day)$/.test(normalized)) return 'দিনে ৪ বার'
  if (/^(five|5) times? (daily|a day)$/.test(normalized)) return 'দিনে ৫ বার'
  if (/^(six|6) times? (daily|a day)$/.test(normalized)) return 'দিনে ৬ বার'
  if (/^(one|1) times? (daily|a day)$/.test(normalized)) return 'দিনে ১ বার'
  if (/^(two|2) times? (daily|a day)$/.test(normalized)) return 'দিনে ২ বার'
  if (normalized === 'every hour' || normalized === 'hourly') return 'প্রতি ঘণ্টায় ১ বার'
  if (normalized === 'at bedtime' || normalized === 'every night') return 'রাতে ঘুমানোর আগে ১ বার'
  if (normalized === 'as needed' || normalized === 'when required' || normalized === 'prn' || normalized === 'sos') return 'প্রয়োজন অনুযায়ী'
  if (['od', 'qd', 'once daily'].includes(normalized)) return 'দিনে ১ বার'
  if (['bd', 'bid'].includes(normalized)) return 'দিনে ২ বার'
  if (['tds', 'tid'].includes(normalized)) return 'দিনে ৩ বার'
  if (['qid'].includes(normalized)) return 'দিনে ৪ বার'
  if (['hs'].includes(normalized)) return 'রাতে ঘুমানোর আগে ১ বার'
  if (['q2h', 'q4h', 'q6h', 'q8h', 'q12h'].includes(normalized)) {
    const hours = normalized.match(/\d+/)?.[0]
    return `প্রতি ${toBanglaDigits(hours)} ঘণ্টা পরপর`
  }
  const interval = normalized.match(/^(?:every|each)\s+(\d+)\s+hours?$/)
  if (interval) return `প্রতি ${toBanglaDigits(interval[1])} ঘণ্টা পরপর`
  const timesDaily = normalized.match(/^(\d+)\s*times?\s*(?:a\s+day|daily)$/)
  if (timesDaily) return `দিনে ${toBanglaDigits(timesDaily[1])} বার`
  const shorthand = normalized.match(/^(\d+)\s*[x×]\s*(?:daily|a day)$/)
  if (shorthand) return `দিনে ${toBanglaDigits(shorthand[1])} বার`
  if (/[\u0980-\u09FF]/.test(text)) return toBanglaDigits(text)
  return 'বাংলায় ব্যবহারের সময় লিখুন'
}

function formatBanglaDuration(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const match = text.match(/^(\d+(?:\.\d+)?)\s*(days?|weeks?|months?)$/i)
  if (!match) return toBanglaDigits(text)
  const unit = match[2].toLowerCase().replace(/s$/, '')
  const banglaUnit = unit === 'day' ? 'দিন' : unit === 'week' ? 'সপ্তাহ' : 'মাস'
  return `${toBanglaDigits(match[1])} ${banglaUnit}`
}

function formatBanglaMealTiming(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const label = mealTimingOptionLabel(text)
  if (label) return label
  const normalized = text.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
  if (['with meal', 'with food', 'খাবারের সঙ্গে', 'খাবার সঙ্গে'].includes(normalized)) return 'খাবার সঙ্গে'
  if (/[\u0980-\u09FF]/.test(text)) return toBanglaDigits(text)
  return 'খাবারের সময় নির্দেশনা'
}

function formatBanglaRoute(value) {
  const text = String(value || '').trim()
  const route = text.toLowerCase()
  if (route === 'ophthalmic') return 'চোখে'
  if (route === 'oral') return 'মুখে'
  if (route === 'topical') return 'ত্বকে'
  return text
}

function formatBanglaEyeSide(value) {
  const side = String(value || '').trim().toLowerCase()
  if (side === 'both eyes') return 'দুই চোখে'
  if (side === 'right eye') return 'ডান চোখে'
  if (side === 'left eye') return 'বাম চোখে'
  return String(value || '').trim()
}

function formatBanglaInstruction(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const normalized = text.toLowerCase().replace(/[.!\s]+$/g, '').replace(/\s+/g, ' ')
  const translations = {
    'shake well before use': 'ব্যবহারের আগে ভালোভাবে ঝাঁকিয়ে নিন।',
    'wash hands before use': 'ব্যবহারের আগে হাত ধুয়ে নিন।',
    'do not touch the dropper tip': 'ড্রপারের মুখে স্পর্শ করবেন না।',
    'do not touch the tip of the dropper': 'ড্রপারের মুখে স্পর্শ করবেন না।',
    'close eyes for 1 minute after use': 'ব্যবহারের পর ১ মিনিট চোখ বন্ধ রাখুন।',
    'wait 5 minutes between eye drops': 'একাধিক চোখের ড্রপ ব্যবহারের মাঝে ৫ মিনিট অপেক্ষা করুন।',
    'keep refrigerated': 'ফ্রিজে রাখুন।',
    'for external use only': 'শুধুমাত্র বাহ্যিক ব্যবহারের জন্য।',
    'use at bedtime': 'রাতে ঘুমানোর আগে ব্যবহার করুন।',
    'apply at bedtime': 'রাতে ঘুমানোর আগে প্রয়োগ করুন।',
    'instill one drop': '১ ফোঁটা দিন।',
    'instill 1 drop': '১ ফোঁটা দিন।',
    'instill one drop in affected eye': 'আক্রান্ত চোখে ১ ফোঁটা দিন।',
    'instill one drop in both eyes': 'দুই চোখে ১ ফোঁটা দিন।',
    'apply a small ribbon': 'অল্প পরিমাণ মলম প্রয়োগ করুন।',
    'apply a thin ribbon': 'পাতলা ফিতা পরিমাণ মলম প্রয়োগ করুন।',
    'close the eye gently after use': 'ব্যবহারের পর চোখ আলতো করে বন্ধ রাখুন।',
    'wait 5 minutes between medicines': 'একাধিক ওষুধ ব্যবহারের মাঝে ৫ মিনিট অপেক্ষা করুন।',
    'wait 10 minutes between medicines': 'একাধিক ওষুধ ব্যবহারের মাঝে ১০ মিনিট অপেক্ষা করুন।',
    'remove contact lenses before use': 'ব্যবহারের আগে কন্টাক্ট লেন্স খুলে ফেলুন।',
    'do not drive after use': 'ব্যবহারের পর গাড়ি চালাবেন না।',
  }
  if (translations[normalized]) return translations[normalized]
  if (/[\u0980-\u09FF]/.test(text)) return text
  return 'নির্দেশনাটি বাংলায় লিখুন।'
}

function formatAmount(value) {
  return new Intl.NumberFormat('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)
}

function printDocument() {
  window.print()
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-BD', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function statusClass(status) {
  return { waiting: 'warning', in_progress: 'info', completed: 'success' }[status] || 'neutral'
}

function statusLabel(status) {
  return { waiting: 'Waiting', in_progress: 'In progress', completed: 'Completed' }[status] || 'Waiting'
}
</script>

<style scoped>
.doctor-consultation { display: grid; gap: 17px; padding-bottom: 8px; }
.doctor-consultation .page-head { margin: 0; align-items: center; }
.back-link { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 7px; color: var(--primary); font-size: 13px; font-weight: 700; }
.page-title span { color: var(--primary); }
.head-actions { display: flex; align-items: center; gap: 12px; }
.detail-status { min-height: 40px; display: inline-flex; align-items: center; }
.visit-sticky-block { position: sticky; top: 70px; z-index: 35; display: grid; gap: 12px; padding: 6px 0; background: var(--bg); }
.visit-sticky-block-static { display: contents; }
.visit-context-row { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 3fr); align-items: start; gap: 16px; }
.visit-context-row-investigation { grid-template-columns: minmax(0, 1fr); }
.patient-banner { display: flex; align-items: center; gap: 17px; padding: 17px 20px; }
.visit-context-row .patient-banner { min-width: 0; flex-wrap: wrap; }
.patient-avatar { width: 46px; height: 46px; flex: 0 0 auto; display: grid; place-items: center; border-radius: 14px; color: white; background: linear-gradient(135deg, #6366f1, #06b6d4); }
.patient-banner-name, .patient-banner-detail, .patient-serial { display: grid; gap: 4px; }
.patient-banner-name { min-width: 150px; }
.patient-banner-name span, .patient-banner-detail span, .patient-serial span { color: var(--muted); font-size: 11px; }
.patient-banner-name strong { font-size: 16px; text-transform: capitalize; }
.patient-banner-detail { padding-left: 18px; border-left: 1px solid var(--border); }
.patient-banner-detail strong, .patient-serial strong { color: var(--text); font-size: 13px; }
.patient-serial { margin-left: auto; text-align: right; }
.patient-code-label { color: #4f46e5; font-size: 11px; font-weight: 700; }
.patient-history-card { position: relative; z-index: 1; padding: 17px 20px; }
.patient-history-card.is-open { z-index: 20; }
.visit-context-row .patient-history-card { min-width: 0; }
.patient-history-header { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.patient-history-header > div { display: grid; gap: 3px; }
.patient-history-header h2 { margin: 0; color: var(--text); font-size: 15px; }
.patient-history-header span, .patient-history-empty { color: var(--muted); font-size: 12px; }
.patient-history-header button { display: inline-flex; align-items: center; gap: 6px; }
.history-chevron-open { transform: rotate(180deg); }
.patient-history-content { position: absolute; top: calc(100% + 8px); right: 0; left: 0; z-index: 30; display: grid; gap: 12px; max-height: min(62vh, 520px); overflow-y: auto; margin: 0; padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: #fff; box-shadow: 0 18px 40px #17255424; }
.patient-history-empty { margin: 0; padding: 14px; border: 1px dashed var(--border); border-radius: 10px; }
.patient-history-visit { display: grid; gap: 7px; padding: 14px; border: 1px solid var(--border); border-radius: 11px; background: #fbfcff; }
.patient-history-visit > header { display: flex; justify-content: space-between; gap: 12px; color: var(--text); font-size: 13px; }
.patient-history-visit-toggle { display: inline-flex; align-items: center; gap: 7px; padding: 0; border: 0; color: inherit; background: transparent; font: inherit; text-align: left; cursor: pointer; }
.patient-history-visit-toggle:focus-visible { outline: 2px solid #6366f1; outline-offset: 4px; border-radius: 3px; }
.patient-history-visit-details { display: grid; gap: 7px; }
.patient-history-empty-visit { color: var(--muted) !important; }
.patient-history-visit time { color: var(--muted); font-weight: 500; }
.patient-history-visit p { margin: 0; color: #334155; font-size: 12px; white-space: pre-wrap; }
.patient-history-prescription { display: grid; gap: 5px; margin-top: 2px; color: #334155; font-size: 12px; }
.patient-history-prescription ul { display: grid; gap: 5px; margin: 0; padding-left: 18px; }
.patient-history-prescription li span { display: block; color: var(--muted); }
.print-preview-root { position: relative; z-index: 150; }
.print-preview-backdrop { position: fixed; inset: 0; display: grid; place-items: center; overflow: auto; padding: 20px; background: rgba(15, 23, 42, .64); }
.print-preview-sheet { width: min(940px, 100%); max-height: calc(100vh - 40px); overflow: auto; border-radius: 16px; background: #f1f5f9; box-shadow: 0 24px 80px #0f172a55; }
.print-preview-actions { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 16px; border-bottom: 1px solid var(--border); color: var(--muted); background: #fff; font-size: 12px; }
.print-preview-actions > div { display: flex; gap: 8px; }
.print-document { width: min(210mm, calc(100% - 40px)); min-height: 260mm; margin: 20px auto; padding: 18mm 15mm; color: #172033; background: #fff; box-shadow: 0 5px 22px #0f172a1c; font-family: Arial, sans-serif; font-size: 11px; line-height: 1.45; }
.prescription-letterhead { display: grid; grid-template-columns: 1fr 1fr 1fr; align-items: center; gap: 10px; padding: 0 0 10px; border-bottom: 2px solid var(--header-accent); }
.prescription-letterhead > div { min-width: 0; display: flex; flex-direction: column; line-height: 1.35; }
.letterhead-doctor-bn, .letterhead-hospital-bn { font-family: "Noto Sans Bengali", "Nirmala UI", sans-serif; }
.letterhead-doctor-bn { align-items: flex-start; }
.letterhead-doctor-en { align-items: flex-start; }
.letterhead-hospital-bn { align-items: center; text-align: center; }
.prescription-letterhead h1, .prescription-letterhead h2 { margin: 0 0 2px; color: #172033; line-height: 1.25; }
.letterhead-doctor-bn h1 { font-size: 17px; }
.letterhead-hospital-bn h2 { color: var(--header-accent); font-size: 15px; }
.letterhead-doctor-en h2 { font-size: 14px; }
.letterhead-doctor-bn strong, .letterhead-doctor-en strong { color: #a13f45; font-size: 10px; }
.letterhead-hospital-bn strong { margin-top: 2px; padding: 1px 8px; color: #fff; background: #397d56; font-size: 10px; }
.prescription-letterhead span, .prescription-letterhead b { font-size: 8px; }
.prescription-letterhead b { color: #9f3944; }
.prescription-patient-strip { display: grid; grid-template-columns: 1.5fr .75fr 1fr; margin: 12px 0; border: 1px solid #9ba5b1; background: #f5f7f8; }
.prescription-patient-strip > div { display: flex; align-items: center; gap: 5px; min-width: 0; padding: 7px 9px; border-right: 1px solid #cbd5e1; }
.prescription-patient-strip > div:last-child { border-right: 0; }
.prescription-patient-strip span { color: #475569; font-size: 9px; white-space: nowrap; }
.prescription-patient-strip strong { overflow-wrap: anywhere; font-size: 10px; }
.investigation-letterhead { display: grid; grid-template-columns: 52px minmax(0, 1fr) 112px; align-items: center; gap: 12px; padding: 4px 0 10px; border-bottom: 2px solid var(--header-accent); color: var(--header-accent); }
.investigation-letterhead-logo { display: grid; place-items: center; width: 48px; height: 48px; border: 2px solid var(--header-accent); border-radius: 50%; color: var(--header-accent); }
.investigation-letterhead-logo img { width: 100%; height: 100%; padding: 5px; border-radius: 50%; object-fit: contain; }
.investigation-letterhead-center { min-width: 0; display: flex; flex-direction: column; align-items: center; text-align: center; line-height: 1.3; }
.investigation-letterhead-center h1 { margin: 0 0 3px; color: var(--header-accent); font-size: 20px; font-weight: 800; }
.investigation-letterhead-center .investigation-hospital-title-bn { font-family: "Noto Sans Bengali", "Nirmala UI", sans-serif; font-size: 16px; }
.investigation-letterhead-center strong { padding: 2px 12px; color: #fff; background: #448260; font-size: 11px; letter-spacing: .2px; }
.investigation-letterhead-center span, .investigation-letterhead-center b { color: #365d47; font-size: 10px; }
.investigation-letterhead-contact { display: flex; flex-direction: column; align-items: center; padding: 6px 4px; background: #eef4ef; color: #365d47; line-height: 1.3; text-align: center; }
.investigation-letterhead-contact span { font-size: 10px; }
.investigation-letterhead-contact strong { color: var(--header-accent); font-size: 14px; }
.investigation-letterhead-contact small { margin-top: 5px; color: #64748b; font-size: 7px; font-weight: 700; letter-spacing: .5px; }
.investigation-patient-strip, .consultation-patient-strip { grid-template-columns: 1.25fr 1.3fr .85fr 1.1fr; }
.print-document-header { display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: 12px; padding-bottom: 15px; border-bottom: 2px solid #5b45e8; }
.print-brand-mark { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; color: #fff; background: linear-gradient(135deg, #5b45e8, #08a9d0); }
.print-document-header h1 { margin: 0; color: #172033; font-size: 17px; letter-spacing: .3px; }
.print-document-header p { margin: 3px 0 0; color: #64748b; font-size: 11px; }
.print-sample-stamp { padding: 6px 9px; border: 1px solid #ea580c; border-radius: 6px; color: #c2410c; font-size: 9px; font-weight: 800; letter-spacing: .5px; text-align: center; }
.print-document-title { margin: 17px 0 12px; font-size: 16px; }
.print-patient-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid #dbe2ed; border-radius: 7px; }
.print-patient-grid > div { display: grid; gap: 3px; min-height: 52px; align-content: center; padding: 8px 10px; border-right: 1px solid #dbe2ed; border-bottom: 1px solid #dbe2ed; }
.print-patient-grid > div:nth-child(3n) { border-right: 0; }
.print-patient-grid > div:nth-last-child(-n + 2) { border-bottom: 0; }
.print-patient-grid span, .print-detail > span { color: #64748b; font-size: 9px; }
.print-detail > span { font-weight: 700; }
.print-patient-grid strong { font-size: 10px; }
.print-section { margin-top: 17px; break-inside: avoid; }
.print-section h3 { display: flex; align-items: center; justify-content: space-between; margin: 0 0 8px; padding-bottom: 5px; border-bottom: 1px solid #cbd5e1; color: #172033; font-size: 12px; }
.print-section h3 small { color: #7c3aed; font-size: 9px; font-weight: 700; }
.print-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 16px; }
.print-detail { min-width: 0; }
.print-detail.wide { grid-column: 1 / -1; }
.print-detail p { margin: 2px 0 0; font-weight: 400; white-space: pre-wrap; overflow-wrap: anywhere; }
.chief-complaint-print { white-space: pre-line; }
.print-table { width: 100%; border-collapse: collapse; font-size: 9px; }
.print-table th, .print-table td { padding: 6px 5px; border: 1px solid #dbe2ed; text-align: left; vertical-align: top; }
.print-table th { color: #475569; background: #f8fafc; font-size: 8px; text-transform: uppercase; }
.print-table td small { color: #64748b; font-size: 8px; }
.print-instruction-row td { padding-top: 2px; border-top: 0; color: #334155; font-size: 8px; }
.print-instruction-row strong { color: #475569; }
.print-advice-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px 16px; margin-top: 8px; }
.print-medicine-instruction { margin-top: 4px; font-size: 9px; }
.print-document-footer { display: grid; grid-template-columns: 1fr 1fr; gap: 22px 30px; margin-top: 27px; }
.print-document-footer > div { display: grid; gap: 22px; }
.print-document-footer > div span { color: #475569; font-size: 9px; }
.print-document-footer i { display: block; width: 75%; border-top: 1px solid #64748b; }
.print-document-footer p { grid-column: 1 / -1; margin: 0; padding-top: 8px; border-top: 1px solid #e2e8f0; color: #c2410c; font-size: 9px; font-weight: 700; text-align: center; }
.print-order-status { display: flex; justify-content: space-between; gap: 16px; margin-top: 14px; padding: 10px 12px; border: 1px solid #fed7aa; border-radius: 7px; background: #fff7ed; }
.print-order-status > div { display: grid; gap: 3px; }
.print-order-status span { color: #9a3412; font-size: 9px; }
.print-order-status strong { color: #c2410c; font-size: 10px; }
.print-payment-instruction { display: grid; gap: 5px; margin-top: 15px; padding: 11px 12px; border-left: 3px solid #ea580c; background: #fff7ed; }
.print-payment-instruction strong { color: #9a3412; font-size: 10px; }
.print-payment-instruction span { color: #7c2d12; font-size: 9px; }
.investigation-slip-footer { margin-top: 24px; }
.capitalize { text-transform: capitalize; }
.consultation-tabs { display: flex; align-items: center; gap: 5px; padding: 5px; border: 1px solid var(--border); border-radius: 14px; background: #fff; width: fit-content; max-width: 100%; }
.visit-page-link { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 15px; border-radius: 10px; color: var(--muted); font-size: 13px; font-weight: 650; text-decoration: none; white-space: nowrap; }
.visit-tab-button { border: 0; background: transparent; cursor: pointer; font-family: inherit; }
.visit-page-link.active { color: var(--primary); background: #f0efff; }
.workspace-grid { display: grid; grid-template-columns: minmax(0, 1fr) 310px; align-items: start; gap: 17px; }
.clinical-tab-workspace { grid-template-columns: minmax(0, 1fr) 320px; gap: 32px; }
.clinical-tab-workspace.consultation-full-width { grid-template-columns: minmax(0, 1fr); }
.clinical-main-column { min-width: 0; }
.clinical-review-column { position: sticky; top: 250px; max-height: calc(100vh - 268px); overflow-y: auto; padding-right: 4px; scrollbar-gutter: stable; }
.workspace-card, .side-card { padding: 21px; }
.surgery-advice-card { display: grid; gap: 4px; }
.surgery-advice-fields { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 2fr); gap: 14px; }
.surgery-advice-empty { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.section-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 21px; }
.section-heading h2, .side-title h2 { margin: 0; color: var(--text); font-size: 16px; }
.section-heading p { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.section-icon { width: 38px; height: 38px; flex: 0 0 auto; display: grid; place-items: center; border-radius: 12px; }
.section-icon.blue { color: #2563eb; background: #eff6ff; }
.section-icon.violet { color: #6d4aff; background: #f2efff; }
.section-icon.cyan { color: #0891b2; background: #ecfeff; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
.field { display: grid; gap: 7px; min-width: 0; }
.field > span { color: #475569; font-size: 12px; font-weight: 650; }
.field b { color: #dc2626; }
.field input, .field select, .field textarea { width: 100%; min-height: 42px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; outline: none; color: var(--text); background: #fff; font: inherit; font-size: 13px; }
.field textarea { min-height: 78px; resize: vertical; }
.field input:focus, .field select:focus, .field textarea:focus { border-color: #9384ff; box-shadow: 0 0 0 3px #6d4aff16; }
.field.full { grid-column: 1 / -1; }
.clinical-summary-card { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 15px; padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: #fbfcff; }
.clinical-summary-eye-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 12px; min-width: 0; }
.clinical-summary-eye-fields > .field:first-child > span { display: flex; align-items: center; min-height: 30px; }
.clinical-pair-card { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 15px; padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: #fbfcff; }
.clinical-advice-pair { grid-template-columns: minmax(0, 1fr); }
.clinical-advice-pair .advice-checkbox-list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.acuity-field-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 30px; }
.acuity-field-heading label { color: #475569; font-size: 12px; font-weight: 650; }
.acuity-add-button { width: 30px; height: 30px; flex: 0 0 auto; color: var(--primary); }
.acuity-option-backdrop { position: fixed; inset: 0; z-index: 120; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.acuity-option-dialog { display: flex; flex-direction: column; width: min(500px, 100%); max-height: min(620px, calc(100vh - 48px)); overflow: hidden; }
.acuity-option-dialog > form { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: hidden; }
.acuity-option-dialog-head { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 20px 22px; border-bottom: 1px solid var(--border); }
.acuity-option-dialog-head h2 { margin: 0; color: var(--text); font-size: 18px; }
.acuity-option-dialog-head p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.acuity-option-dialog-body { display: grid; flex: 1; gap: 18px; min-height: 0; overflow-y: auto; padding: 20px 22px; }
.acuity-option-dialog-actions { display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 15px 22px; border-top: 1px solid var(--border); background: white; }
.required { color: #dc2626; font-weight: 800; }
.input-invalid { border-color: #dc2626; }
.field-error { display: block; margin-top: 6px; color: #dc2626; font-size: 12px; }
.side-column { display: grid; gap: 14px; }
.side-card { padding: 18px; }
.report-list-card { display: grid; gap: 14px; }
.report-count { margin-left: auto; display: grid; min-width: 23px; height: 23px; place-items: center; border-radius: 999px; color: #047857; background: #ecfdf5; font-size: 11px; font-weight: 700; }
.submitted-report-list { display: grid; gap: 9px; }
.submitted-report-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px; border: 1px solid var(--border); border-radius: 11px; background: #fcfcff; }
.submitted-report-item > div { display: grid; min-width: 0; gap: 4px; }
.submitted-report-item strong { overflow-wrap: anywhere; color: var(--text); font-size: 12px; }
.submitted-report-item span, .report-empty { color: var(--muted); font-size: 11px; }
.submitted-report-item .review-status { color: #047857; font-size: 10px; font-weight: 700; }
.report-empty { margin: 0; line-height: 1.5; }
.investigation-report-backdrop { position: fixed; inset: 0; z-index: 130; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.investigation-report-table-dialog { display: flex; flex-direction: column; width: min(940px, calc(100vw - 64px)); max-height: min(680px, calc(100vh - 72px)); overflow: hidden; }
.investigation-reports-table-wrap { min-height: 0; overflow: auto; padding: 14px 18px; }
.investigation-reports-table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
.investigation-reports-table th, .investigation-reports-table td { padding: 13px 14px; border-bottom: 1px solid var(--border); color: #475569; font-size: 12px; line-height: 1.6; text-align: left; vertical-align: top; white-space: pre-wrap; overflow-wrap: anywhere; }
.investigation-reports-table thead th { position: sticky; top: 0; z-index: 1; color: #344054; background: #f8f9fc; font-size: 11px; font-weight: 750; }
.investigation-reports-table tbody th { color: var(--text); font-weight: 700; }
.investigation-reports-table thead th:first-child, .investigation-reports-table tbody th { width: 23%; }
.investigation-reports-empty { padding: 28px 14px !important; color: var(--muted) !important; text-align: center !important; }
.investigation-report-summary-card > p { margin: 8px 0 12px; color: var(--muted); font-size: 11px; line-height: 1.5; }
.report-table-trigger { display: flex; width: 100%; min-height: 42px; align-items: center; justify-content: center; gap: 8px; font-size: 12px; font-weight: 700; }
.report-table-trigger strong { color: var(--primary); }
.report-table-trigger:disabled { cursor: not-allowed; opacity: .55; }
@media (max-width: 700px) { .investigation-reports-table { min-width: 680px; } .investigation-reports-table-wrap { padding: 12px; } }
.investigation-report-dialog { display: flex; flex-direction: column; width: min(680px, 100%); max-height: min(760px, calc(100vh - 48px)); overflow: hidden; }
.investigation-report-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 22px 24px; border-bottom: 1px solid var(--border); }
.investigation-report-header h2 { margin: 0; color: var(--text); font-size: 19px; }
.investigation-report-header p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.investigation-report-body { display: grid; gap: 18px; overflow-y: auto; padding: 22px 24px; }
.investigation-report-body section { padding: 15px; border: 1px solid var(--border); border-radius: 12px; background: #fcfcff; }
.investigation-report-body h3 { margin: 0 0 8px; color: var(--text); font-size: 13px; }
.investigation-report-body section p { margin: 0; color: #334155; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.report-performed-at { margin: 0; color: var(--muted); font-size: 12px; }
.investigation-report-footer { display: flex; justify-content: flex-end; padding: 14px 24px; border-top: 1px solid var(--border); }
.side-title { display: flex; align-items: center; gap: 9px; color: var(--primary); }
.side-title h2 { font-size: 14px; }
.progress-list { display: grid; gap: 0; margin: 18px 0 0; padding: 0; list-style: none; }
.progress-list li { position: relative; display: flex; gap: 11px; min-height: 58px; color: #94a3b8; }
.progress-list li:not(:last-child)::after { position: absolute; top: 27px; left: 12px; width: 1px; height: 31px; background: #e2e8f0; content: ''; }
.progress-list li > span { width: 25px; height: 25px; flex: 0 0 auto; display: grid; place-items: center; border: 1px solid #dbe1ea; border-radius: 50%; background: white; font-size: 11px; font-weight: 700; }
.progress-list li.current { color: var(--primary); }
.progress-list li.current > span { border-color: var(--primary); color: white; background: var(--primary); }
.progress-list li div { display: grid; align-content: start; gap: 3px; padding-top: 2px; }
.progress-list strong { color: var(--text); font-size: 12px; }
.progress-list small { color: var(--muted); font-size: 11px; }
.info-note { display: flex; gap: 10px; padding: 13px; border: 1px solid #dbeafe; border-radius: 12px; color: #2563eb; background: #eff6ff; }
.info-note p { margin: 0; color: #475569; font-size: 11px; line-height: 1.55; }
.prescription-heading { margin-bottom: 18px; }
.stage-chip, .linked-tag { margin-left: auto; padding: 7px 10px; border-radius: 999px; color: #5b45d6; background: #f2efff; font-size: 11px; font-weight: 700; white-space: nowrap; }
.stage-select { min-width: 190px; margin-left: auto; }
.medicine-list { display: grid; gap: 12px; }
.medicine-row { padding: 15px; border: 1px solid var(--border); border-radius: 13px; background: #fcfcff; }
.medicine-row-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 13px; color: var(--text); font-size: 13px; }
.medicine-fields { display: grid; gap: 12px; }
.medicine-primary-fields { display: grid; grid-template-columns: minmax(220px, 2.2fr) minmax(82px, .8fr) minmax(145px, 1.1fr) minmax(100px, .9fr) minmax(100px, .9fr) minmax(90px, .8fr) minmax(200px, 1.5fr); gap: 12px; }
.clinical-tab-workspace .medicine-primary-fields { grid-template-columns: minmax(0, 2.1fr) minmax(0, .85fr) minmax(0, 1.25fr) repeat(3, minmax(0, .95fr)); }
.medicine-primary-fields > .field { min-width: 0; }
.medicine-primary-fields > .meal-timing-field { min-width: 200px; }
.clinical-tab-workspace .medicine-primary-fields > .meal-timing-field { min-width: 0; }
.meal-timing-field select { padding-right: 26px; font-size: 12px; }
.medicine-secondary-fields { display: grid; grid-template-columns: minmax(180px, .9fr) minmax(280px, 2fr); gap: 12px; }
.medicine-name { min-width: 0; }
.medicine-combobox { position: relative; }
.medicine-combobox-control { position: relative; display: flex; align-items: center; }
.medicine-combobox-control > svg { position: absolute; left: 12px; z-index: 1; color: var(--muted); pointer-events: none; }
.medicine-combobox-control input { padding-right: 38px; padding-left: 36px; }
.medicine-combobox-toggle { position: absolute; right: 5px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; color: var(--muted); background: transparent; }
.medicine-combobox-toggle:hover:not(:disabled) { color: var(--primary); background: #f5f3ff; }
.medicine-combobox-toggle:disabled { cursor: not-allowed; opacity: .5; }
.medicine-combobox-options { position: absolute; top: calc(100% + 5px); left: 0; right: 0; z-index: 20; max-height: 240px; overflow-y: auto; padding: 5px; border: 1px solid var(--border); border-radius: 11px; background: #fff; box-shadow: 0 12px 30px rgba(15, 23, 42, .14); }
.medicine-combobox-option { display: block; width: 100%; padding: 10px 11px; border-radius: 7px; color: var(--text); background: #fff; font: inherit; font-size: 13px; text-align: left; }
.medicine-combobox-option:hover, .medicine-combobox-option[aria-selected="true"] { color: var(--primary); background: #f5f3ff; }
.medicine-combobox-empty { padding: 12px 11px; color: var(--muted); font-size: 12px; }
.medicine-combobox-create { display: flex; align-items: center; gap: 8px; width: 100%; margin-top: 4px; padding: 10px 11px; border-top: 1px solid var(--border); border-radius: 7px; color: var(--primary); background: #fff; font: inherit; font-size: 12px; font-weight: 650; text-align: left; cursor: pointer; }
.medicine-combobox-create:hover { background: #f5f3ff; }
.review-prescription-modal-header { display: flex; align-items: center; gap: 16px; padding: 22px 28px; border-bottom: 1px solid #e7e5ff; background: linear-gradient(115deg, #f5f3ff 0%, #ffffff 72%); }
.review-prescription-header-icon { display: grid; width: 48px; height: 48px; flex: 0 0 auto; place-items: center; border: 1px solid #ddd6fe; border-radius: 15px; color: #6845e8; background: linear-gradient(145deg, #fff 0%, #ede9fe 100%); box-shadow: 0 6px 16px rgba(109, 76, 232, .12); }
.review-prescription-header-copy { flex: 1; min-width: 0; }
.review-prescription-header-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 5px; }
.review-prescription-eyebrow { color: #7257d9; font-size: 10px; font-weight: 800; letter-spacing: .1em; }
.review-report-chip { display: inline-flex; align-items: center; gap: 5px; max-width: min(420px, 100%); overflow: hidden; padding: 4px 8px; border: 1px solid #e3e8f2; border-radius: 999px; color: #53627a; background: rgba(255,255,255,.85); font-size: 10px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.review-prescription-header-copy h2 { margin: 0; color: #182033; font-size: 20px; letter-spacing: -.02em; }
.review-prescription-header-copy p { margin: 4px 0 0; color: #69758b; font-size: 12px; line-height: 1.5; }
.review-prescription-editor { gap: 16px; }
.review-prescription-heading { padding-top: 14px; padding-bottom: 14px; border-bottom-color: #e9e7fb; box-shadow: 0 5px 12px rgba(28, 35, 62, .035); }
.review-prescription-heading-copy { display: flex; min-width: 0; align-items: center; gap: 10px; }
.review-prescription-section-icon { display: grid; width: 36px; height: 36px; flex: 0 0 auto; place-items: center; border-radius: 11px; color: #6441df; background: #f0edff; }
.review-prescription-heading h3 { color: #20243a; font-size: 14px; }
.review-prescription-heading p { color: #7b8498; font-size: 11px; }
.review-prescription-count { margin-left: 3px; padding: 4px 8px; border: 1px solid #e5e7eb; border-radius: 999px; color: #596579; background: #fff; font-size: 10px; font-weight: 700; white-space: nowrap; }
.review-add-medicine-button { flex: 0 0 auto; box-shadow: 0 5px 12px rgba(99, 67, 220, .15); }
.review-prescription-list .medicine-row { padding: 15px 17px 17px; border-color: #e5e8f1; background: linear-gradient(180deg, #fff 0%, #fcfcff 100%); box-shadow: 0 3px 10px rgba(23, 32, 56, .035); transition: border-color .16s ease, box-shadow .16s ease; }
.review-prescription-list .medicine-row:hover { border-color: #cfc8f9; box-shadow: 0 7px 18px rgba(44, 38, 87, .07); }
.review-medicine-card-head { gap: 10px; margin-bottom: 14px; }
.review-medicine-card-title { min-width: 0; color: #252b3d; font-size: 13px; }
.review-follow-up-note-panel { display: grid; gap: 12px; padding: 15px 17px; border: 1px solid #e6e8f0; border-radius: 14px; background: #f8f9fc; }
.review-note-heading { display: flex; align-items: center; gap: 10px; }
.review-note-icon { display: grid; width: 32px; height: 32px; flex: 0 0 auto; place-items: center; border-radius: 10px; color: #5865c8; background: #eceeff; }
.review-note-heading > div { display: grid; gap: 2px; }
.review-note-heading strong { color: #30384a; font-size: 12px; }
.review-note-heading small { color: #7b8498; font-size: 10px; }
.review-note-optional { margin-left: auto; color: #8a92a3; font-size: 9px; font-weight: 800; letter-spacing: .08em; }
.review-follow-up-note-panel .field { margin: 0; }
.review-follow-up-note-panel textarea { border-color: #dce1eb; background: #fff; }
.review-decision-footer { align-items: center; padding-top: 14px; background: #fff; }
@media (max-width: 640px) { .review-prescription-modal-header { align-items: flex-start; gap: 11px; padding: 17px; } .review-prescription-header-icon { width: 40px; height: 40px; border-radius: 12px; } .review-prescription-header-copy h2 { font-size: 17px; } .review-prescription-heading-copy { align-items: flex-start; flex-wrap: wrap; } .review-prescription-count { margin-left: 46px; } .review-prescription-heading { flex-direction: row; align-items: center; } }
.review-decision-modal.review-prescription-modal { width: min(1320px, calc(100vw - 64px)); }
.review-prescription-editor { display: grid; gap: 13px; }
.review-prescription-heading { position: sticky; top: 0; z-index: 30; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -20px -24px 0; padding: 12px 24px; border-bottom: 1px solid var(--border); background: #fff; }
.review-prescription-heading h3 { margin: 0; color: var(--text); font-size: 15px; }
.review-prescription-heading p { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.review-prescription-list { display: grid; gap: 10px; }
.review-prescription-list .medicine-primary-fields { grid-template-columns: minmax(220px, 2fr) repeat(6, minmax(105px, 1fr)); }
.review-prescription-list .medicine-name { grid-column: auto; }
.review-prescription-list .medicine-secondary-fields { grid-template-columns: minmax(170px, .8fr) minmax(260px, 2fr); }
@media (max-width: 980px) { .review-prescription-list .medicine-primary-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); } .review-prescription-list .medicine-name { grid-column: span 2; } }
@media (max-width: 640px) { .review-prescription-heading { align-items: flex-start; flex-direction: column; } .review-prescription-list .medicine-primary-fields, .review-prescription-list .medicine-secondary-fields { grid-template-columns: 1fr; } .review-prescription-list .medicine-name { grid-column: auto; } }
.review-decision-backdrop { position: fixed; inset: 0; z-index: 1100; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.review-decision-modal { width: min(560px, 100%); max-height: min(760px, calc(100vh - 48px)); overflow: hidden; border: 1px solid var(--border); border-radius: 18px; background: #fff; box-shadow: 0 24px 80px rgba(15, 23, 42, .25); }
.review-decision-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 21px 24px; border-bottom: 1px solid var(--border); }
.review-decision-header h2 { margin: 0; color: var(--text); font-size: 18px; }
.review-decision-header p { margin: 5px 0 0; color: var(--muted); font-size: 12px; line-height: 1.5; }
.review-decision-body { display: grid; gap: 15px; max-height: calc(100vh - 220px); overflow-y: auto; padding: 20px 24px; }
.review-decision-body textarea { min-height: 96px; resize: vertical; }
.review-decision-footer { display: flex; justify-content: flex-end; gap: 9px; padding: 15px 24px 20px; border-top: 1px solid var(--border); }
@media (max-width: 560px) { .review-decision-backdrop { padding: 12px; } .review-decision-header, .review-decision-body { padding-right: 17px; padding-left: 17px; } .review-prescription-heading { margin-right: -17px; margin-left: -17px; padding-right: 17px; padding-left: 17px; } .review-decision-footer { padding-right: 17px; padding-left: 17px; } }

.medicine-create-backdrop { position: fixed; inset: 0; z-index: 1300; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .55); }
.medicine-create-modal { width: min(680px, 100%); overflow: hidden; border: 1px solid var(--border); border-radius: 18px; background: #fff; box-shadow: 0 24px 80px rgba(15, 23, 42, .25); }
.medicine-create-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 21px 24px; border-bottom: 1px solid var(--border); }
.medicine-create-header h2 { margin: 0; color: var(--text); font-size: 18px; }
.medicine-create-header p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.medicine-create-form { padding: 20px 24px 22px; }
.medicine-create-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
.medicine-create-error { color: #b91c1c; font-size: 11px; }
.medicine-create-error-summary { margin: 14px 0 0; padding: 10px 12px; border: 1px solid #fecaca; border-radius: 9px; color: #991b1b; background: #fff7f7; font-size: 12px; }
.medicine-create-footer { display: flex; justify-content: flex-end; gap: 9px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); }
.medicine-instructions { min-width: 0; }
.complaint-picker { min-width: 0; }
.complaint-picker-menu { width: 100%; padding: 10px; border: 1px solid var(--border); border-radius: 11px; background: #fff; }
.complaint-picker-search-row { display: grid; grid-template-columns: minmax(0, 1fr) 38px; align-items: center; gap: 8px; margin: 0 0 7px; }
.complaint-picker-search { display: block; box-sizing: border-box; width: 100%; min-height: 38px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px; }
.complaint-add-button { width: 38px; height: 38px; color: var(--primary); }
.complaint-picker-list { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); grid-auto-rows: 40px; gap: 4px 8px; max-height: 172px; min-height: 172px; overflow: auto; align-content: start; }
.complaint-picker-option { display: flex; width: 100%; min-height: 40px; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 7px; color: var(--text); cursor: pointer; }
.complaint-picker-option:hover { background: #f5f3ff; }
.complaint-picker-option input { flex: 0 0 16px; width: 16px; min-width: 16px; height: 16px; min-height: 16px; margin: 0; padding: 0; accent-color: var(--primary); }
.complaint-picker-option span { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 13px; line-height: 1.35; }
.complaint-picker-empty { margin: 0; padding: 11px 8px; color: var(--muted); font-size: 12px; }
.selected-complaint-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.selected-complaint-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px 4px 9px; border-radius: 999px; color: #5141bd; background: #f0edff; font-size: 11px; }
.selected-complaint-chip button { display: grid; place-items: center; padding: 1px; border: 0; color: inherit; background: transparent; cursor: pointer; }
.advice-checkbox-list { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px 12px; padding: 8px; border: 1px solid var(--border); border-radius: 10px; background: #fff; }
.advice-picker-option { display: flex; align-items: center; gap: 9px; padding: 9px; border-radius: 7px; color: var(--text); font-size: 13px; cursor: pointer; }
.advice-picker-option:hover { background: #f5f3ff; }
.advice-picker-option input { flex: 0 0 16px; width: 16px; height: 16px; margin: 1px 0 0; accent-color: var(--primary); }
.advice-picker-option span { min-width: 0; overflow-wrap: anywhere; line-height: 1.4; }
.advice-picker-empty { grid-column: 1 / -1; margin: 0; padding: 10px; color: var(--muted); font-size: 12px; }
.complaint-create-backdrop { position: fixed; inset: 0; z-index: 120; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.complaint-create-dialog { display: flex; flex-direction: column; width: min(560px, 100%); max-height: min(700px, calc(100vh - 48px)); overflow: hidden; }
.complaint-create-dialog > form { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: hidden; }
.complaint-create-header { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 22px 24px; border-bottom: 1px solid var(--border); }
.complaint-create-header h2 { margin: 0; color: var(--text); font-size: 19px; }
.complaint-create-header p { margin: 5px 0 0; color: var(--muted); font-size: 12.5px; }
.complaint-create-body { display: grid; flex: 1; gap: 18px; min-height: 0; overflow-y: auto; padding: 22px 24px 8px; }
.complaint-create-body .field { display: grid; gap: 7px; }
.complaint-create-error { margin: 0; color: #b91c1c; font-size: 12px; }
.complaint-create-footer { display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 16px 24px 22px; border-top: 1px solid var(--border); }
.icon-button { width: 31px; height: 31px; display: grid; place-items: center; border: 1px solid var(--border); border-radius: 9px; color: var(--muted); background: white; cursor: pointer; }
.icon-button.danger { color: #dc2626; }
.add-medicine { margin-top: 14px; border-color: #c4b5fd; color: #5b45e8; background: #f5f3ff; }
.add-medicine:hover:not(:disabled) { border-color: #7c3aed; color: #fff; background: #6d3ce5; }
.followup-field { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--border); }
.linked-receipt { display: flex; align-items: center; gap: 11px; padding: 13px; border: 1px solid #bae6fd; border-radius: 12px; color: #0284c7; background: #f0f9ff; }
.linked-receipt div { display: grid; gap: 3px; }
.linked-receipt strong { color: var(--text); font-size: 12px; }
.linked-receipt span:not(.linked-tag) { color: var(--muted); font-size: 11px; }
.linked-tag { color: #0369a1; background: #dff5ff; }
.investigation-preview { display: grid; grid-template-columns: minmax(200px, 2fr) minmax(120px, 1fr) minmax(120px, 1fr) auto; align-items: end; gap: 12px; margin: 18px 0 14px; }
.investigation-preview input[readonly] { color: #475569; background: #f8fafc; }
.add-investigation { min-height: 42px; }
.ordered-tests { display: grid; }
.ordered-test-item { border-top: 1px solid var(--border); }
.ordered-test { display: flex; align-items: center; gap: 12px; padding: 12px 2px; }
.ordered-test > div:first-child { display: grid; gap: 3px; }
.ordered-test > div:first-child strong { font-size: 12px; }
.ordered-test > div:first-child span, .ordered-test-discount small { color: var(--muted); font-size: 11px; }
.ordered-test-discount { display: grid; gap: 3px; margin-left: auto; text-align: right; }
.ordered-test-discount strong { font-size: 12px; }
.ordered-test-payable { display: grid; gap: 3px; min-width: 96px; text-align: right; }
.ordered-test-payable small { color: var(--muted); font-size: 11px; }
.ordered-test-payable strong { color: #059669; font-size: 12px; }
.edit-investigation { flex: 0 0 auto; }
.investigation-edit-row { display: grid; grid-template-columns: minmax(180px, 2fr) minmax(125px, 1fr) minmax(125px, 1fr) auto; align-items: end; gap: 10px; padding: 14px 2px; }
.investigation-edit-actions { display: flex; gap: 7px; }
.investigation-edit-actions .btn { white-space: nowrap; }
.order-total-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; padding: 15px; border: 1px solid #c7d2fe; border-radius: 12px; background: #f5f3ff; }
.order-total-row span { color: #475569; font-size: 12px; }
.order-total-row strong { color: #5b45e8; font-size: 18px; }
.pending-order-note { border-color: #fed7aa; color: #c2410c; background: #fff7ed; }
.empty-tests { padding: 20px; border: 1px dashed #cbd5e1; border-radius: 11px; color: var(--muted); text-align: center; font-size: 12px; }
.followup-card > p { margin: 12px 0; color: var(--muted); font-size: 12px; line-height: 1.55; }
.choice-card { display: flex; align-items: flex-start; gap: 10px; margin-top: 9px; padding: 12px; border: 1px solid var(--border); border-radius: 11px; cursor: pointer; }
.choice-card input { margin-top: 3px; accent-color: var(--primary); }
.choice-card span { display: grid; gap: 4px; }
.choice-card strong { font-size: 12px; }
.choice-card small { color: var(--muted); font-size: 11px; }
.review-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.followup-notes { margin-top: 15px; }
.workspace-footer { position: sticky; bottom: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 15px; border: 1px solid var(--border); border-radius: 13px; background: #ffffffed; box-shadow: 0 -5px 22px #1725540a; backdrop-filter: blur(8px); }
.workspace-footer > span { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 11px; }
.workspace-footer > div { display: flex; gap: 9px; }
.draft-dot { width: 7px; height: 7px; border-radius: 50%; background: #f59e0b; }
.draft-dot.saved { background: #10b981; }
.detail-empty { min-height: 180px; display: grid; place-items: center; color: var(--muted); }
.appointment-error { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 15px; border: 1px solid #fecaca; border-radius: 12px; color: #991b1b; background: #fff7f7; }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 1080px) { .complaint-picker-list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 560px) { .complaint-picker-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1100px) { .visit-context-row { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 1080px) { .workspace-grid { grid-template-columns: minmax(0, 1fr) 275px; } .clinical-review-column { top: 350px; max-height: calc(100vh - 368px); } .medicine-primary-fields, .clinical-tab-workspace .medicine-primary-fields { grid-template-columns: repeat(4, minmax(0, 1fr)); } .medicine-name { grid-column: span 2; } }
@media (max-width: 760px) { .patient-banner { flex-wrap: wrap; } .patient-banner-detail { padding-left: 10px; } .patient-serial { margin-left: 0; text-align: left; } .workspace-grid { grid-template-columns: 1fr; } .side-column { grid-template-columns: 1fr; } .clinical-review-column { position: static; max-height: none; overflow: visible; padding-right: 0; } .patient-history-content { max-height: 55vh; } .surgery-advice-fields { grid-template-columns: 1fr; } .workspace-footer { position: static; align-items: stretch; flex-direction: column; } .workspace-footer > div { justify-content: flex-end; } }
@media (max-width: 760px) { .investigation-edit-row { grid-template-columns: 1fr 1fr; } .investigation-edit-row .field:first-child { grid-column: 1 / -1; } .investigation-edit-actions { grid-column: 1 / -1; justify-content: flex-end; } }
@media (max-width: 560px) { .medicine-create-backdrop { align-items: start; padding: 12px; } .medicine-create-header, .medicine-create-form { padding-right: 17px; padding-left: 17px; } .medicine-create-fields { grid-template-columns: 1fr; } }
@media (max-width: 900px) { .clinical-summary-card, .clinical-pair-card { grid-template-columns: 1fr; } .clinical-tab-workspace { grid-template-columns: 1fr; } .clinical-review-column { position: static; max-height: none; overflow: visible; padding-right: 0; } }
@media (max-width: 560px) { .clinical-summary-eye-fields { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .advice-checkbox-list { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .acuity-option-backdrop { align-items: start; padding: 12px; } .acuity-option-dialog-head, .acuity-option-dialog-body { padding-right: 17px; padding-left: 17px; } .acuity-option-dialog-actions { padding-right: 17px; padding-left: 17px; } }
@media (max-width: 560px) { .complaint-create-backdrop { align-items: start; padding: 12px; } .complaint-create-header, .complaint-create-body { padding-right: 17px; padding-left: 17px; } .complaint-create-footer { padding-right: 17px; padding-left: 17px; } }
@media (max-width: 560px) { .doctor-consultation .page-head { align-items: flex-start; flex-direction: column; } .head-actions { width: 100%; justify-content: space-between; } .consultation-tabs { width: 100%; overflow-x: auto; } .visit-page-link { padding: 0 10px; font-size: 12px; } .workspace-card { padding: 16px; } .form-grid, .medicine-primary-fields, .clinical-tab-workspace .medicine-primary-fields, .medicine-secondary-fields { grid-template-columns: 1fr; } .medicine-name, .medicine-instructions { grid-column: auto; } .investigation-preview { grid-template-columns: 1fr 1fr; } .investigation-preview .field:first-child { grid-column: 1 / -1; } .add-investigation { grid-column: 1 / -1; } .stage-chip { display: none; } .ordered-test { flex-wrap: wrap; } .ordered-test-payable { margin-left: auto; } .investigation-edit-row { grid-template-columns: 1fr; } .investigation-edit-row .field:first-child, .investigation-edit-actions { grid-column: auto; } }
@media print {
  @page { size: A4; margin: 12mm; }
  :global(body) { background: #fff !important; }
  :global(body > *:not(.print-preview-root)) { display: none !important; }
  .print-preview-root { position: static; z-index: auto; display: block; }
  .print-preview-backdrop { position: static; display: block; overflow: visible; padding: 0; background: #fff; }
  .print-preview-sheet { width: auto; max-height: none; overflow: visible; border-radius: 0; background: #fff; box-shadow: none; }
  .print-preview-actions { display: none; }
  .print-document { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }
  .prescription-letterhead { grid-template-columns: 1fr 1fr 1fr; }
  .investigation-letterhead { grid-template-columns: 48px minmax(0, 1fr) 105px; }
  .print-section, .print-table tr, .print-patient-grid, .print-detail { break-inside: avoid; }
}

.review-decision-modal.review-prescription-modal { width: min(1180px, calc(100vw - 80px)); }
.review-prescription-modal-header { gap: 13px; padding: 17px 22px; }
.review-prescription-header-icon { width: 42px; height: 42px; border-radius: 13px; }
.review-prescription-header-copy h2 { font-size: 19px; }
.review-prescription-title-count { color: #7257d9; font-size: .86em; font-weight: 750; }
.review-prescription-header-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 9px; }
.review-add-medicine-button { flex: 0 0 auto; box-shadow: 0 5px 12px rgba(99, 67, 220, .15); }
.review-prescription-modal-body { gap: 11px; padding: 14px 20px; }
.review-prescription-editor { gap: 10px; }
.review-prescription-list .medicine-row { padding: 12px 14px 14px; }
.review-prescription-list .medicine-fields { gap: 9px; }
.review-prescription-list .medicine-primary-fields, .review-prescription-list .medicine-secondary-fields { gap: 10px; }
.review-medicine-card-head { gap: 9px; margin-bottom: 10px; }
.review-follow-up-note-panel { gap: 9px; padding: 12px 14px; }
@media (max-width: 640px) {
  .review-prescription-modal-header { align-items: flex-start; gap: 10px; padding: 14px; }
  .review-prescription-header-icon { width: 38px; height: 38px; }
  .review-prescription-header-actions { flex-direction: column-reverse; align-items: flex-end; gap: 6px; }
  .review-prescription-header-actions .review-add-medicine-button { padding: 0 9px; font-size: 11px; }
  .review-prescription-header-copy h2 { font-size: 16px; }
  .review-prescription-header-copy p { font-size: 11px; }
  .review-prescription-modal-body { padding: 12px; }
}
</style>
