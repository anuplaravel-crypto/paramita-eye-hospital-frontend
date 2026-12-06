<template>
  <main class="page-content technician-page">
    <header class="page-heading"><div><h1>My Investigation Tasks</h1><p>Review assigned investigations and prepare their reports.</p></div><button class="btn btn-outline" type="button" :disabled="loading" @click="loadTasks">Refresh</button></header>
    <section class="task-toolbar card">
      <label class="task-search"><Search :size="18" aria-hidden="true" /><input v-model="search" type="search" placeholder="Search patient, receipt, or investigation" aria-label="Search investigation tasks" /></label>
      <label class="filter-label"><span>From date</span><input v-model="fromDate" class="input" type="date" aria-label="Filter tasks from date" /></label>
      <label class="filter-label"><span>To date</span><input v-model="toDate" class="input" type="date" aria-label="Filter tasks to date" /></label>
      <label class="filter-label"><span>Report status</span><select v-model="statusFilter" class="input" aria-label="Filter tasks by report status"><option value="all">All statuses</option><option value="pending">Pending</option><option value="draft">Draft</option><option value="submitted">Submitted</option></select></label><span class="task-count">{{ filteredTasks.length }} tasks</span>
    </section>
    <div v-if="dateRangeError" class="page-error" role="alert">{{ dateRangeError }}</div>
    <div v-if="error" class="page-error" role="alert"><span>{{ error }}</span><button class="btn btn-outline btn-sm" type="button" @click="loadTasks">Try again</button></div>
    <section class="card task-table-card" aria-label="Assigned investigation tasks" :aria-busy="loading">
      <div v-if="loading" class="empty" role="status">Loading investigation tasks...</div>
      <div v-else-if="!filteredTasks.length" class="empty"><FlaskConical :size="30" /><h3>{{ tasks.length ? 'No matching tasks' : 'No investigation tasks assigned' }}</h3><p>{{ tasks.length ? 'Try a different search, status, or date range.' : 'Assigned, paid investigations will appear here.' }}</p></div>
      <div v-else class="table-wrap"><table class="table task-table"><thead><tr><th>Patient</th><th>Investigation</th><th>Receipt / appointment</th><th>Date</th><th>Report status</th><th class="actions-heading">Action</th></tr></thead><tbody>
        <tr v-for="task in filteredTasks" :key="task.id">
          <td><strong>{{ task.patient_name || '—' }}</strong><small>{{ task.contact_number || 'No phone' }}</small></td>
          <td><strong>{{ task.investigation_name || '—' }}</strong><small v-if="task.remarks">Note: {{ task.remarks }}</small></td>
          <td><strong>{{ task.receipt_number || '—' }}</strong><small v-if="task.appointment_serial_number">Appointment #{{ task.appointment_serial_number }}</small></td>
          <td>{{ formatDate(task.receipt_date) }}</td><td><span class="status-pill" :class="'status-' + task.report_status">{{ statusLabel(task.report_status) }}</span></td>
          <td class="actions-cell"><button class="btn btn-outline btn-sm" type="button" @click.stop.prevent="openReport(task)"><Eye :size="15" /> {{ task.report_status === 'submitted' ? 'View report' : task.report_status === 'draft' ? 'Continue report' : 'Write report' }}</button></td>
        </tr>
      </tbody></table></div>
    </section>
    <Teleport to="body">
    <div v-if="activeTask" class="modal-backdrop" @click.self="closeReport"><section class="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-modal-title">
      <header class="modal-header"><div><h2 id="report-modal-title">{{ isSubmitted ? 'Investigation report' : 'Write investigation report' }}</h2><p>{{ formatPatientName(activeTask.patient_name) }} · {{ activeTask.investigation_name || 'Investigation' }} · Receipt {{ activeTask.receipt_number || '—' }}</p></div><button class="icon-button" type="button" aria-label="Close report" :disabled="saving" @click="closeReport"><X :size="20" /></button></header>
      <div class="modal-body">
        <div class="report-context"><span><small>Patient contact</small><strong>{{ activeTask.contact_number || '—' }}</strong></span><span><small>Doctor</small><strong>{{ activeTask.doctor_name || '—' }}</strong></span><span><small>Receipt date</small><strong>{{ formatDate(activeTask.receipt_date) }}</strong></span></div>
        <label class="form-field" for="report-findings"><span>Findings <b class="required-mark" aria-hidden="true">*</b></span><textarea id="report-findings" v-model="form.findings" rows="7" maxlength="20000" :aria-invalid="Boolean(validationErrors.findings)" :aria-describedby="validationErrors.findings ? 'report-findings-error' : 'report-findings-hint'" placeholder="Enter investigation observations and measurements"></textarea><small v-if="validationErrors.findings" id="report-findings-error" class="field-error">{{ validationErrors.findings }}</small><small v-else id="report-findings-hint" class="field-hint">Record the findings from the performed investigation.</small></label>
        <label class="form-field" for="report-impression"><span>Impression</span><textarea id="report-impression" v-model="form.impression" rows="3" maxlength="5000" :aria-invalid="Boolean(validationErrors.impression)" :aria-describedby="validationErrors.impression ? 'report-impression-error' : undefined" placeholder="Optional interpretation or summary"></textarea><small v-if="validationErrors.impression" id="report-impression-error" class="field-error">{{ validationErrors.impression }}</small></label>
        <div v-if="activeTask.report?.technician_name" class="report-meta"><span>Prepared by {{ activeTask.report.technician_name }}</span><span v-if="activeTask.report.submitted_at">Submitted {{ formatDateTime(activeTask.report.submitted_at) }}</span><span v-if="activeTask.report.updated_at">Last updated {{ formatDateTime(activeTask.report.updated_at) }}</span></div>
      </div>
      <footer class="modal-footer"><button class="btn btn-outline" type="button" :disabled="saving" @click="closeReport">{{ isSubmitted ? 'Close' : 'Cancel' }}</button><template v-if="isSubmitted"><button class="btn btn-primary" type="button" :disabled="saving" @click="saveReport('submitted')">{{ saving ? 'Saving...' : 'Save' }}</button></template><template v-else><button class="btn btn-outline" type="button" :disabled="saving" @click="saveReport('draft')">{{ saving && savingStatus === 'draft' ? 'Saving...' : 'Save draft' }}</button><button class="btn btn-primary" type="button" :disabled="saving" @click="saveReport('submitted')">{{ saving && savingStatus === 'submitted' ? 'Submitting...' : 'Submit report' }}</button></template></footer>
    </section></div>
    </Teleport>
  </main>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Eye, FlaskConical, Search, X } from '@lucide/vue'
import api from '../api/axios'
const tasks = ref([])
const loading = ref(false)
const saving = ref(false)
const savingStatus = ref('')
const error = ref('')
const search = ref('')
const statusFilter = ref('all')
const fromDate = ref('')
const toDate = ref('')
const activeTask = ref(null)
const validationErrors = ref({})
const form = reactive({ findings: '', impression: '' })
const dateRangeError = computed(() => fromDate.value && toDate.value && fromDate.value > toDate.value
  ? 'From date must be on or before the to date.'
  : '')
const filteredTasks = computed(() => {
  const query = search.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (dateRangeError.value) return false
    const statusMatches = statusFilter.value === 'all' || task.report_status === statusFilter.value
    const receiptDate = task.receipt_date || ''
    const dateMatches = (!fromDate.value || receiptDate >= fromDate.value) && (!toDate.value || receiptDate <= toDate.value)
    const text = [task.patient_name, task.contact_number, task.investigation_name, task.receipt_number, task.appointment_serial_number].filter(Boolean).join(' ').toLowerCase()
    return statusMatches && dateMatches && (!query || text.includes(query))
  })
})
const isSubmitted = computed(() => activeTask.value?.report_status === 'submitted')
function statusLabel(status) { return ({ pending: 'Pending', draft: 'Draft', submitted: 'Submitted' })[status] || status }
function formatPatientName(value) {
  const name = String(value || '').trim()
  if (!name) return 'Patient'

  return name.toLocaleLowerCase().replace(/(^|[\s'-])\p{L}/gu, (match) => match.toLocaleUpperCase())
}
function formatDate(value) {
  if (!value) return '—'
  const date = new Date(String(value).slice(0, 10) + 'T00:00:00')
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}
function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
async function loadTasks() {
  loading.value = true
  error.value = ''
  try { const { data } = await api.get('/optometrist/investigation-tasks'); tasks.value = data.data || [] }
  catch (exception) { error.value = exception.response?.data?.message || 'Investigation tasks could not be loaded.' }
  finally { loading.value = false }
}
function openReport(task) { activeTask.value = task; form.findings = task.report?.findings || ''; form.impression = task.report?.impression || ''; validationErrors.value = {} }
function closeReport() { if (saving.value) return; activeTask.value = null; validationErrors.value = {} }
async function saveReport(status) {
  validationErrors.value = {}
  if (status === 'submitted' && !form.findings.trim()) { validationErrors.value.findings = 'Enter findings before submitting this report.'; return }
  const isUpdatingSubmittedReport = isSubmitted.value
  saving.value = true
  savingStatus.value = status
  try {
    const { data } = await api.put('/optometrist/investigation-tasks/' + activeTask.value.id + '/report', { findings: form.findings, impression: form.impression, status })
    const updatedTask = data.data
    const index = tasks.value.findIndex((task) => task.id === updatedTask.id)
    if (index !== -1) tasks.value[index] = updatedTask
    activeTask.value = updatedTask
    toast.success(isUpdatingSubmittedReport ? 'Investigation report updated.' : status === 'submitted' ? 'Investigation report submitted.' : 'Draft saved.')
    if (status === 'submitted') activeTask.value = null
  } catch (exception) {
    const responseErrors = exception.response?.data?.errors || {}
    validationErrors.value.findings = responseErrors.findings?.[0] || ''
    validationErrors.value.impression = responseErrors.impression?.[0] || ''
    const firstMessage = Object.values(responseErrors).flat()[0]
    toast.error(firstMessage || exception.response?.data?.message || 'The report could not be saved.')
  } finally { saving.value = false; savingStatus.value = '' }
}
onMounted(loadTasks)
</script>
<style scoped>
.technician-page{display:grid;gap:18px}.page-heading{display:flex;align-items:center;justify-content:space-between;gap:16px}.page-heading h1{margin:0;font-size:24px}.page-heading p{margin:6px 0 0;color:var(--text-muted,#64748b)}.task-toolbar{display:grid;grid-template-columns:minmax(220px,1.5fr) repeat(2,minmax(145px,.9fr)) minmax(165px,1fr) auto;align-items:end;gap:14px;padding:16px}.task-search{display:flex;align-items:center;gap:10px;min-width:0;padding:0 12px;height:44px;border:1px solid #dbe4f0;border-radius:12px;color:#718096;background:#fff}.task-search input{width:100%;min-width:0;border:0;outline:0;color:#1e293b;background:transparent}.filter-label{display:grid;gap:6px;min-width:0;color:#53627a;font-size:12px;font-weight:700}.task-count{margin:0 0 12px auto;color:#64748b;font-size:13px;white-space:nowrap}.task-table-card{overflow:hidden}.task-table td strong,.task-table td small{display:block}.task-table td small{margin-top:4px;color:#718096;font-size:12px}.actions-cell{text-align:right;white-space:nowrap}.status-pill{display:inline-flex;padding:6px 10px;border-radius:999px;font-size:12px;font-weight:700}.status-pending{background:#fff7e6;color:#a16207}.status-draft{background:#eef2ff;color:#4f46e5}.status-submitted{background:#ecfdf5;color:#047857}.modal-backdrop{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:20px;background:rgb(15 23 42 / 55%)}.report-modal{display:flex;flex-direction:column;width:min(760px,100%);max-height:min(90vh,900px);overflow:hidden;border-radius:18px;background:#fff;box-shadow:0 24px 70px rgb(15 23 42 / 25%)}.modal-header,.modal-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;border-bottom:1px solid #e5eaf2}.modal-header h2{margin:0;font-size:20px}.modal-header p{margin:5px 0 0;color:#64748b;font-size:13px}.modal-footer{justify-content:flex-end;border-top:1px solid #e5eaf2;border-bottom:0}.icon-button{display:grid;place-items:center;width:40px;height:40px;border:0;border-radius:12px;background:#f1f5f9;color:#475569;cursor:pointer}.modal-body{display:grid;gap:18px;overflow:auto;padding:22px}.report-context{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:14px;border-radius:12px;background:#f8fafc}.report-context span,.report-context small,.report-context strong{display:block}.report-context small,.field-hint{color:#64748b;font-size:12px}.report-context strong{margin-top:4px;font-size:13px}.form-field{display:grid;gap:7px;color:#475569;font-size:13px;font-weight:700}.form-field textarea{width:100%;min-height:100px;box-sizing:border-box;resize:vertical;border:1px solid #dbe4f0;border-radius:12px;padding:12px;color:#1e293b;font:inherit;font-weight:400;line-height:1.55}.form-field textarea:focus{outline:2px solid #c7d2fe;border-color:#6366f1}.form-field textarea[readonly]{background:#f8fafc}.required-mark{color:#dc2626}.field-error{color:#dc2626;font-size:12px}.report-meta{display:flex;justify-content:space-between;gap:12px;color:#64748b;font-size:12px}@media(max-width:980px){.task-toolbar{grid-template-columns:repeat(2,minmax(0,1fr))}.task-search{grid-column:1/-1}.task-count{justify-self:end;margin-bottom:12px}}@media(max-width:720px){.page-heading,.task-toolbar{align-items:stretch}.task-toolbar{grid-template-columns:1fr}.task-search{grid-column:auto}.task-count{justify-self:start;margin:0}.page-heading{flex-direction:column}.report-context{grid-template-columns:1fr}.modal-footer{flex-wrap:wrap}}
</style>
