<template>
  <section>
    <header class="page-head">
      <div>
        <h1 class="page-title">Visual Acuity Options</h1>
        <p class="page-sub">Manage the readings doctors can select for the right and left eye during consultations.</p>
      </div>
      <button class="btn btn-primary" type="button" @click="openDialog()"><Plus :size="17" /> Add Option</button>
    </header>

    <div class="toolbar">
      <label class="search-inline">
        <Search :size="17" />
        <input v-model="search" type="search" placeholder="Search visual acuity options..." aria-label="Search visual acuity options" />
      </label>
      <span class="spacer"></span>
      <span class="option-total">{{ filteredOptions.length }} options</span>
    </div>

    <div v-if="pageError" class="page-error" role="alert">
      <span>{{ pageError }}</span>
      <button class="btn btn-outline btn-sm" type="button" @click="loadOptions">Try again</button>
    </div>

    <div class="card options-card">
      <div v-if="loading" class="empty" role="status">Loading visual acuity options...</div>
      <div v-else-if="!filteredOptions.length" class="empty">
        <Eye :size="30" />
        <h4>{{ search ? 'No matching options' : 'No visual acuity options found' }}</h4>
        <p>{{ search ? 'Try a different search.' : 'Add options to make them available in doctor consultations.' }}</p>
      </div>
      <div v-else class="table-wrap">
        <table class="table options-table">
          <thead><tr><th>Eye side</th><th>Value</th><th>Order</th><th>Status</th><th class="actions-heading">Actions</th></tr></thead>
          <tbody>
            <tr v-for="option in filteredOptions" :key="option.id">
              <td>{{ option.eye_side === 'left_eye' ? 'Left Eye' : 'Right Eye' }}</td>
              <td><strong>{{ option.value }}</strong></td>
              <td>{{ option.sort_order }}</td>
              <td><span class="status-pill" :class="option.is_active ? 'status-active' : 'status-inactive'">{{ option.is_active ? 'Active' : 'Inactive' }}</span></td>
              <td>
                <div class="option-actions">
                  <button class="btn btn-outline btn-sm" type="button" @click="openDialog(option, 'view')"><Eye :size="15" /> View</button>
                  <button class="btn btn-outline btn-sm" type="button" @click="openDialog(option, 'edit')"><Pencil :size="15" /> Edit</button>
                  <button class="icon-btn danger-action" type="button" :aria-label="'Delete ' + option.label" @click="deleteOption(option)"><Trash2 :size="16" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="dialogOpen" class="dialog-backdrop" @click.self="closeDialog">
        <section class="option-dialog card" role="dialog" aria-modal="true" aria-labelledby="option-dialog-title">
          <header class="dialog-head">
            <div><h2 id="option-dialog-title">{{ dialogTitle }}</h2><p>{{ dialogDescription }}</p></div>
            <button class="icon-btn" type="button" aria-label="Close dialog" :disabled="saving" @click="closeDialog"><X :size="18" /></button>
          </header>
          <form @submit.prevent="saveOption">
            <div class="dialog-body">
              <div class="field">
                <label for="option-eye-side">Select Eye <span class="required">*</span></label>
                <select id="option-eye-side" v-model="form.eye_side" class="input" :class="{ 'input-invalid': fieldErrors.eye_side }" :disabled="readOnly" required :aria-invalid="Boolean(fieldErrors.eye_side)" :aria-describedby="fieldErrors.eye_side ? 'option-eye-side-error' : undefined">
                  <option value="" disabled>Select an eye</option>
                  <option value="left_eye">Left Eye</option>
                  <option value="right_eye">Right Eye</option>
                </select>
                <small v-if="fieldErrors.eye_side" id="option-eye-side-error" class="field-error" role="alert">{{ fieldErrors.eye_side }}</small>
              </div>
              <div class="field">
                <label for="option-value">Value <span class="required">*</span></label>
                <input id="option-value" v-model.trim="form.value" class="input" :class="{ 'input-invalid': fieldErrors.value }" type="text" maxlength="30" :readonly="readOnly" required :aria-invalid="Boolean(fieldErrors.value)" :aria-describedby="fieldErrors.value ? 'option-value-error' : undefined" />
                <small v-if="fieldErrors.value" id="option-value-error" class="field-error" role="alert">{{ fieldErrors.value }}</small>
                <small v-else class="field-hint">This value is stored for the selected eye and shown in that eye's dropdown.</small>
              </div>
              <div class="form-grid option-settings">
                <div class="field">
                  <label for="option-order">Display order</label>
                  <input id="option-order" v-model.number="form.sort_order" class="input" :class="{ 'input-invalid': fieldErrors.sort_order }" type="number" min="0" max="65535" :readonly="readOnly" :aria-invalid="Boolean(fieldErrors.sort_order)" :aria-describedby="fieldErrors.sort_order ? 'option-order-error' : undefined" />
                  <small v-if="fieldErrors.sort_order" id="option-order-error" class="field-error" role="alert">{{ fieldErrors.sort_order }}</small>
                </div>
                <label v-if="editingOption && !readOnly" class="active-option"><input v-model="form.is_active" type="checkbox" /> <span>Option is active</span></label>
                <div v-if="readOnly" class="field"><span class="field-label">Status</span><span class="status-pill" :class="form.is_active ? 'status-active' : 'status-inactive'">{{ form.is_active ? 'Active' : 'Inactive' }}</span></div>
              </div>
            </div>
            <footer class="dialog-actions">
              <button class="btn btn-outline" type="button" :disabled="saving" @click="closeDialog">{{ readOnly ? 'Close' : 'Cancel' }}</button>
              <button v-if="!readOnly" class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? 'Saving...' : editingOption ? 'Save Changes' : 'Create Option' }}</button>
            </footer>
          </form>
        </section>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="pendingDeleteOption" class="swal-backdrop" @click.self="closeDeleteModal">
        <section class="swal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-option-title" aria-describedby="delete-option-message">
          <div class="swal-warning-icon" aria-hidden="true"><span>!</span></div>
          <h2 id="delete-option-title">Delete visual acuity option?</h2>
          <p id="delete-option-message">Delete the “{{ pendingDeleteOption.value }}” option? This action cannot be undone.</p>
          <div class="swal-actions">
            <button class="swal-cancel" type="button" :disabled="deletingOption" @click="closeDeleteModal">Cancel</button>
            <button class="swal-confirm" type="button" :disabled="deletingOption" @click="confirmDeleteOption">{{ deletingOption ? 'Deleting...' : 'Yes, delete it' }}</button>
          </div>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Eye, Pencil, Plus, Search, Trash2, X } from '@lucide/vue'
import api from '../api/axios'

const options = ref([])
const loading = ref(true)
const saving = ref(false)
const pageError = ref('')
const search = ref('')
const dialogOpen = ref(false)
const dialogMode = ref('create')
const editingOption = ref(null)
const fieldErrors = ref({})
const pendingDeleteOption = ref(null)
const deletingOption = ref(false)
const form = reactive({ eye_side: '', value: '', sort_order: 0, is_active: true })

const filteredOptions = computed(() => {
  const query = search.value.trim().toLowerCase()
  return options.value.filter((option) => [option.eye_side, option.value].some((value) => String(value || '').toLowerCase().includes(query)))
})
const readOnly = computed(() => dialogMode.value === 'view')
const dialogTitle = computed(() => readOnly.value ? 'View Visual Acuity Option' : editingOption.value ? 'Edit Visual Acuity Option' : 'Create Visual Acuity Option')
const dialogDescription = computed(() => readOnly.value ? 'Review this dropdown option.' : editingOption.value ? 'Update this option for doctor consultations.' : 'Add a value to the selected eye dropdown.')

async function loadOptions() {
  loading.value = true
  pageError.value = ''
  try {
    const response = await api.get('/admin/visual-acuity-options')
    options.value = response.data.data || []
  } catch (error) {
    const status = error.response?.status
    pageError.value = status === 401
      ? 'Your session has expired. Sign in again and reload this page.'
      : status === 403
        ? 'Your account is not authorized to manage visual acuity options.'
        : status
          ? 'Visual acuity options could not be loaded (HTTP ' + status + '). Select Try again.'
          : 'The API did not respond. Check that Laravel is running, then select Try again.'
  } finally {
    loading.value = false
  }
}

function resetForm() {
  Object.assign(form, { eye_side: '', value: '', sort_order: options.value.length, is_active: true })
}

async function openDialog(option = null, mode = 'create') {
  dialogMode.value = mode
  editingOption.value = null
  fieldErrors.value = {}
  resetForm()
  if (option) {
    try {
      const response = await api.get('/admin/visual-acuity-options/' + option.id)
      editingOption.value = response.data.data
      Object.assign(form, response.data.data)
    } catch {
      toast.error('The visual acuity option could not be loaded.')
      return
    }
  }
  dialogOpen.value = true
}

function closeDialog() {
  if (!saving.value) dialogOpen.value = false
}

async function saveOption() {
  fieldErrors.value = {}
  saving.value = true
  try {
    const payload = { eye_side: form.eye_side, value: form.value, sort_order: form.sort_order, is_active: form.is_active }
    if (editingOption.value) {
      await api.put('/admin/visual-acuity-options/' + editingOption.value.id, payload)
      toast.success('Visual acuity option updated successfully.')
    } else {
      await api.post('/admin/visual-acuity-options', payload)
      toast.success('Visual acuity option created successfully.')
    }
    dialogOpen.value = false
    await loadOptions()
  } catch (error) {
    const response = error.response?.data
    if (response?.errors) {
      fieldErrors.value = Object.fromEntries(Object.entries(response.errors).map(([key, messages]) => [key, messages[0]]))
    } else {
      toast.error(response?.message || 'The visual acuity option could not be saved.')
    }
  } finally {
    saving.value = false
  }
}

async function deleteOption(option) {
  pendingDeleteOption.value = option
}

function closeDeleteModal() {
  if (!deletingOption.value) pendingDeleteOption.value = null
}

async function confirmDeleteOption() {
  if (!pendingDeleteOption.value || deletingOption.value) return
  deletingOption.value = true
  try {
    await api.delete('/admin/visual-acuity-options/' + pendingDeleteOption.value.id)
    pendingDeleteOption.value = null
    toast.success('Visual acuity option deleted successfully.')
    await loadOptions()
  } catch (error) {
    toast.error(error.response?.data?.message || 'The visual acuity option could not be deleted.')
  } finally {
    deletingOption.value = false
  }
}

onMounted(loadOptions)
</script>

<style scoped>
.options-card { overflow: hidden; }
.options-table { min-width: 760px; }
.actions-heading { text-align: right; }
.option-total { color: var(--muted); font-size: 12px; }
.option-actions { display: flex; justify-content: flex-end; align-items: center; gap: 6px; }
.danger-action { color: #dc2626; }
.swal-backdrop { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 20px; background: rgba(15, 23, 42, .45); animation: swal-fade-in .15s ease-out; }
.swal-dialog { width: min(430px, 100%); padding: 30px 28px 24px; border-radius: 16px; background: #fff; box-shadow: 0 24px 70px rgba(15, 23, 42, .28); text-align: center; animation: swal-pop-in .18s ease-out; }
.swal-warning-icon { display: grid; place-items: center; width: 76px; height: 76px; margin: 0 auto 18px; border: 4px solid #f8bb86; border-radius: 50%; color: #f8bb86; }
.swal-warning-icon span { font-size: 48px; font-weight: 300; line-height: 1; }
.swal-dialog h2 { margin: 0; color: #334155; font-size: 23px; font-weight: 600; }
.swal-dialog p { margin: 12px 0 24px; color: #64748b; font-size: 15px; line-height: 1.5; }
.swal-actions { display: flex; justify-content: center; gap: 10px; }
.swal-actions button { min-width: 112px; padding: 10px 16px; border: 0; border-radius: 7px; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
.swal-actions button:disabled { opacity: .65; cursor: wait; }
.swal-cancel { background: #94a3b8; }
.swal-confirm { background: #e64942; }
.swal-confirm:hover:not(:disabled) { background: #d73730; }
@keyframes swal-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes swal-pop-in { from { transform: scale(.94); opacity: .6; } to { transform: scale(1); opacity: 1; } }
.dialog-backdrop { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; overflow-y: auto; padding: 24px; background: rgba(15, 23, 42, .56); }
.option-dialog { display: flex; flex-direction: column; width: min(560px, 100%); max-height: min(700px, calc(100vh - 48px)); overflow: hidden; }
.option-dialog > form { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: hidden; }
.dialog-head { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 20px 22px; border-bottom: 1px solid var(--border); }
.dialog-head h2 { margin: 0; color: var(--text); font-size: 18px; }
.dialog-head p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.dialog-head .icon-btn { flex: 0 0 auto; }
.dialog-body { display: grid; flex: 1; gap: 16px; min-height: 0; overflow-y: auto; padding: 20px 22px; }
.option-settings { align-items: end; }
.required { color: #dc2626; font-weight: 800; }
.field-hint { display: block; margin-top: 6px; color: var(--muted); font-size: 12px; }
.input-invalid { border-color: #dc2626; }
.field-error { display: block; margin-top: 6px; color: #dc2626; font-size: 12px; }
.active-option { display: flex; align-items: center; gap: 8px; min-height: 42px; color: var(--text); font-size: 13px; }
.dialog-actions { display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 15px 22px; border-top: 1px solid var(--border); background: white; }
@media (max-width: 640px) { .option-settings { grid-template-columns: 1fr; } }
</style>
