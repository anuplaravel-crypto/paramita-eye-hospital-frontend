<template>
  <section>
    <header class="page-head">
      <div>
        <h1 class="page-title">Diagnoses</h1>
        <p class="page-sub">Manage the diagnosis catalog grouped by clinical category.</p>
      </div>
      <button class="btn btn-primary" type="button" @click="openDialog()"><Plus :size="17" /> Add Diagnosis</button>
    </header>

    <div class="toolbar">
      <label class="search-inline">
        <Search :size="17" />
        <input v-model="search" type="search" placeholder="Search diagnoses..." aria-label="Search diagnoses" />
      </label>
      <span class="spacer"></span>
      <span class="diagnosis-total">{{ filteredDiagnoses.length }} diagnoses</span>
    </div>

    <div v-if="pageError" class="page-error" role="alert">
      <span>{{ pageError }}</span>
      <button class="btn btn-outline btn-sm" type="button" @click="loadDiagnoses">Try again</button>
    </div>

    <div class="card diagnoses-card">
      <div v-if="loading" class="empty" role="status">Loading diagnoses...</div>
      <div v-else-if="!filteredDiagnoses.length" class="empty">
        <FileText :size="30" />
        <h4>{{ search ? 'No matching diagnoses' : 'No diagnoses found' }}</h4>
        <p>{{ search ? 'Try a different search.' : 'Add diagnoses to the clinical catalog.' }}</p>
      </div>
      <div v-else class="table-wrap">
        <table class="table diagnoses-table">
          <thead><tr><th>Diagnosis</th><th>Category</th><th>Description</th><th>Order</th><th>Status</th><th class="actions-heading">Actions</th></tr></thead>
          <tbody>
            <tr v-for="diagnosis in filteredDiagnoses" :key="diagnosis.id">
              <td><strong>{{ diagnosis.name }}</strong></td>
              <td><span class="category-pill">{{ diagnosis.category }}</span></td>
              <td class="description-cell">{{ diagnosis.description || '—' }}</td>
              <td>{{ diagnosis.sort_order }}</td>
              <td><span class="status-pill" :class="diagnosis.is_active ? 'status-active' : 'status-inactive'">{{ diagnosis.is_active ? 'Active' : 'Inactive' }}</span></td>
              <td>
                <div class="diagnosis-actions">
                  <button class="btn btn-outline btn-sm" type="button" @click="openDialog(diagnosis, 'view')"><Eye :size="15" /> View</button>
                  <button class="btn btn-outline btn-sm" type="button" @click="openDialog(diagnosis, 'edit')"><Pencil :size="15" /> Edit</button>
                  <button class="icon-btn danger-action" type="button" :aria-label="'Delete ' + diagnosis.name" @click="deleteDiagnosis(diagnosis)"><Trash2 :size="16" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="dialogOpen" class="dialog-backdrop" @click.self="closeDialog">
        <section class="diagnosis-dialog card" role="dialog" aria-modal="true" aria-labelledby="diagnosis-dialog-title">
          <header class="dialog-head">
            <div><h2 id="diagnosis-dialog-title">{{ dialogTitle }}</h2><p>{{ dialogDescription }}</p></div>
            <button class="icon-btn" type="button" aria-label="Close dialog" :disabled="saving" @click="closeDialog"><X :size="18" /></button>
          </header>
          <form @submit.prevent="saveDiagnosis">
            <div class="dialog-body">
              <div class="field">
                <label for="diagnosis-category">Category <span class="required">*</span></label>
                <select id="diagnosis-category" v-model="form.category" class="input" :class="{ 'input-invalid': fieldErrors.category }" :disabled="readOnly" required :aria-invalid="Boolean(fieldErrors.category)" :aria-describedby="fieldErrors.category ? 'diagnosis-category-error' : undefined">
                  <option value="" disabled>Select a category</option>
                  <option v-for="category in categories" :key="category" :value="category">{{ category }}</option>
                </select>
                <small v-if="fieldErrors.category" id="diagnosis-category-error" class="field-error" role="alert">{{ fieldErrors.category }}</small>
              </div>
              <div class="field">
                <label for="diagnosis-name">Diagnosis name <span class="required">*</span></label>
                <input id="diagnosis-name" v-model.trim="form.name" class="input" :class="{ 'input-invalid': fieldErrors.name }" type="text" maxlength="255" :readonly="readOnly" required :aria-invalid="Boolean(fieldErrors.name)" :aria-describedby="fieldErrors.name ? 'diagnosis-name-error' : undefined" />
                <small v-if="fieldErrors.name" id="diagnosis-name-error" class="field-error" role="alert">{{ fieldErrors.name }}</small>
              </div>
              <div class="field">
                <label for="diagnosis-description">Description</label>
                <textarea id="diagnosis-description" v-model.trim="form.description" class="input" :class="{ 'input-invalid': fieldErrors.description }" rows="3" maxlength="5000" :readonly="readOnly" :aria-invalid="Boolean(fieldErrors.description)" :aria-describedby="fieldErrors.description ? 'diagnosis-description-error' : undefined"></textarea>
                <small v-if="fieldErrors.description" id="diagnosis-description-error" class="field-error" role="alert">{{ fieldErrors.description }}</small>
              </div>
              <div class="form-grid diagnosis-options">
                <div class="field">
                  <label for="diagnosis-order">Display order</label>
                  <input id="diagnosis-order" v-model.number="form.sort_order" class="input" :class="{ 'input-invalid': fieldErrors.sort_order }" type="number" min="0" max="65535" :readonly="readOnly" :aria-invalid="Boolean(fieldErrors.sort_order)" :aria-describedby="fieldErrors.sort_order ? 'diagnosis-order-error' : undefined" />
                  <small v-if="fieldErrors.sort_order" id="diagnosis-order-error" class="field-error" role="alert">{{ fieldErrors.sort_order }}</small>
                </div>
                <label v-if="editingDiagnosis && !readOnly" class="active-option"><input v-model="form.is_active" type="checkbox" /> <span>Diagnosis is active</span></label>
                <div v-if="readOnly" class="field"><span class="field-label">Status</span><span class="status-pill" :class="form.is_active ? 'status-active' : 'status-inactive'">{{ form.is_active ? 'Active' : 'Inactive' }}</span></div>
              </div>
            </div>
            <footer class="dialog-actions">
              <button class="btn btn-outline" type="button" :disabled="saving" @click="closeDialog">{{ readOnly ? 'Close' : 'Cancel' }}</button>
              <button v-if="!readOnly" class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? 'Saving...' : editingDiagnosis ? 'Save Changes' : 'Create Diagnosis' }}</button>
            </footer>
          </form>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Eye, FileText, Pencil, Plus, Search, Trash2, X } from '@lucide/vue'
import api from '../api/axios'

const categories = ['Eyelid', 'Lacrimal', 'Conjunctiva', 'Cornea', 'Refraction & Lens', 'Glaucoma', 'Uveitis']
const diagnoses = ref([])
const loading = ref(true)
const saving = ref(false)
const pageError = ref('')
const search = ref('')
const dialogOpen = ref(false)
const dialogMode = ref('create')
const editingDiagnosis = ref(null)
const fieldErrors = ref({})
const form = reactive({ category: 'Eyelid', name: '', description: '', sort_order: 0, is_active: true })

const filteredDiagnoses = computed(() => {
  const query = search.value.trim().toLowerCase()
  return diagnoses.value.filter((diagnosis) => [diagnosis.name, diagnosis.category, diagnosis.description].some((value) => String(value || '').toLowerCase().includes(query)))
})
const readOnly = computed(() => dialogMode.value === 'view')
const dialogTitle = computed(() => readOnly.value ? 'View Diagnosis' : editingDiagnosis.value ? 'Edit Diagnosis' : 'Create Diagnosis')
const dialogDescription = computed(() => readOnly.value ? 'Review this diagnosis option.' : editingDiagnosis.value ? 'Update the diagnosis option doctors can select.' : 'Add a diagnosis to the clinical catalog.')

async function loadDiagnoses() {
  loading.value = true
  pageError.value = ''
  try {
    const response = await api.get('/admin/diagnoses')
    diagnoses.value = response.data.data || []
  } catch (error) {
    const status = error.response?.status
    pageError.value = status === 401
      ? 'Your session has expired. Sign in again and reload this page.'
      : status === 403
        ? 'Your account is not authorized to manage diagnoses.'
        : status
          ? 'Diagnoses could not be loaded (HTTP ' + status + '). Select Try again.'
          : 'The API did not respond. Check that Laravel is running, then select Try again.'
  } finally {
    loading.value = false
  }
}

function resetForm() {
  Object.assign(form, { category: 'Eyelid', name: '', description: '', sort_order: diagnoses.value.length, is_active: true })
}

async function openDialog(diagnosis = null, mode = 'create') {
  dialogMode.value = mode
  editingDiagnosis.value = null
  fieldErrors.value = {}
  resetForm()
  if (diagnosis) {
    try {
      const response = await api.get('/admin/diagnoses/' + diagnosis.id)
      editingDiagnosis.value = response.data.data
      Object.assign(form, response.data.data)
    } catch {
      toast.error('The diagnosis could not be loaded.')
      return
    }
  }
  dialogOpen.value = true
}

function closeDialog() {
  if (!saving.value) dialogOpen.value = false
}

async function saveDiagnosis() {
  fieldErrors.value = {}
  saving.value = true
  try {
    const payload = { category: form.category, name: form.name, description: form.description || null, sort_order: form.sort_order, is_active: form.is_active }
    if (editingDiagnosis.value) {
      await api.put('/admin/diagnoses/' + editingDiagnosis.value.id, payload)
      toast.success('Diagnosis updated successfully.')
    } else {
      await api.post('/admin/diagnoses', payload)
      toast.success('Diagnosis created successfully.')
    }
    dialogOpen.value = false
    await loadDiagnoses()
  } catch (error) {
    const response = error.response?.data
    if (response?.errors) {
      fieldErrors.value = Object.fromEntries(Object.entries(response.errors).map(([key, messages]) => [key, messages[0]]))
    } else {
      toast.error(response?.message || 'The diagnosis could not be saved.')
    }
  } finally {
    saving.value = false
  }
}

async function deleteDiagnosis(diagnosis) {
  if (!window.confirm('Delete the "' + diagnosis.name + '" diagnosis?')) return
  try {
    await api.delete('/admin/diagnoses/' + diagnosis.id)
    toast.success('Diagnosis deleted successfully.')
    await loadDiagnoses()
  } catch (error) {
    toast.error(error.response?.data?.message || 'The diagnosis could not be deleted.')
  }
}

onMounted(loadDiagnoses)
</script>

<style scoped>
.diagnoses-card { overflow: hidden; }
.diagnoses-table { min-width: 850px; }
.actions-heading { text-align: right; }
.category-pill { display: inline-flex; border-radius: 999px; padding: 4px 9px; background: #f1efff; color: #5b45d6; font-size: 11px; font-weight: 700; white-space: nowrap; }
.description-cell { max-width: 420px; color: var(--muted); }
.diagnosis-total { color: var(--muted); font-size: 12px; }
.diagnosis-actions { display: flex; justify-content: flex-end; align-items: center; gap: 6px; }
.danger-action { color: #dc2626; }
.dialog-backdrop { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.diagnosis-dialog { display: flex; flex-direction: column; width: min(560px, 100%); max-height: min(700px, calc(100vh - 48px)); overflow: hidden; }
.diagnosis-dialog > form { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: hidden; }
.dialog-head { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 20px 22px; border-bottom: 1px solid var(--border); }
.dialog-head h2 { margin: 0; color: var(--text); font-size: 18px; }
.dialog-head p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.dialog-head .icon-btn { flex: 0 0 auto; }
.dialog-body { display: grid; flex: 1; gap: 16px; min-height: 0; overflow-y: auto; padding: 20px 22px; }
.diagnosis-options { align-items: end; }
.active-option { display: flex; align-items: center; gap: 8px; min-height: 42px; color: var(--text); font-size: 13px; }
.dialog-actions { display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 15px 22px; border-top: 1px solid var(--border); background: white; }
@media (max-width: 640px) { .diagnosis-options { grid-template-columns: 1fr; } }
</style>
