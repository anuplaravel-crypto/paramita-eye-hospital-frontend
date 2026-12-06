<template>
  <section>
    <header class="page-head">
      <div>
        <h1 class="page-title">Surgery Advice</h1>
        <p class="page-sub">Manage the surgery options doctors can recommend during consultation.</p>
      </div>
      <button class="btn btn-primary" type="button" @click="openDialog()"><Plus :size="17" /> Add {{ activeTabLabel }}</button>
    </header>

    <div class="option-tabs" role="tablist" aria-label="Surgery advice fields">
      <button v-for="tab in tabs" :key="tab.key" class="option-tab" :class="{ active: activeTab === tab.key }" type="button" role="tab" :aria-selected="activeTab === tab.key" @click="activeTab = tab.key">
        {{ tab.label }} <span>{{ tab.count }}</span>
      </button>
    </div>

    <div class="toolbar">
      <label class="search-inline"><Search :size="17" /><input v-model="search" type="search" :placeholder="'Search ' + activeTabLabel.toLowerCase() + '...'" :aria-label="'Search ' + activeTabLabel.toLowerCase()" /></label>
      <span class="spacer"></span><span class="option-total">{{ filteredAdvices.length }} options</span>
    </div>

    <div v-if="pageError" class="page-error" role="alert"><span>{{ pageError }}</span><button class="btn btn-outline btn-sm" type="button" @click="loadAdvices">Try again</button></div>

    <div class="card options-card">
      <div v-if="loading" class="empty" role="status">Loading surgery advice...</div>
      <div v-else-if="!filteredAdvices.length" class="empty">
        <Stethoscope :size="30" /><h4>{{ search ? 'No matching ' + activeTabLabel.toLowerCase() : 'No ' + activeTabLabel.toLowerCase() + ' found' }}</h4>
        <p>{{ search ? 'Try another search.' : 'Add options for doctors to use.' }}</p>
      </div>
      <div v-else class="table-wrap">
        <table class="table options-table">
          <thead><tr><th>{{ activeTabLabel }} value</th><th>Order</th><th>Status</th><th class="actions-heading">Actions</th></tr></thead>
          <tbody>
            <tr v-for="advice in filteredAdvices" :key="advice.id">
              <td><strong>{{ displayValue(advice.value) }}</strong></td><td>{{ advice.display_order }}</td>
              <td><span class="status-pill" :class="advice.is_active ? 'status-active' : 'status-inactive'">{{ advice.is_active ? 'Active' : 'Inactive' }}</span></td>
              <td><div class="option-actions">
                <button class="btn btn-outline btn-sm" type="button" @click="openDialog(advice, 'view')"><Eye :size="15" /> View</button>
                <button class="btn btn-outline btn-sm" type="button" @click="openDialog(advice, 'edit')"><Pencil :size="15" /> Edit</button>
                <button class="icon-btn danger-action" type="button" :aria-label="'Delete ' + displayValue(advice.value)" @click="deleteAdvice(advice)"><Trash2 :size="16" /></button>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="dialogOpen" class="dialog-backdrop" @click.self="closeDialog">
        <section class="advice-dialog card" role="dialog" aria-modal="true" aria-labelledby="advice-dialog-title">
          <header class="dialog-head"><div><h2 id="advice-dialog-title">{{ dialogTitle }}</h2><p>{{ dialogDescription }}</p></div>
            <button class="icon-btn" type="button" aria-label="Close dialog" :disabled="saving" @click="closeDialog"><X :size="18" /></button>
          </header>
          <form @submit.prevent="saveAdvice">
            <div class="dialog-body">
              <div class="field">
                <label :for="activeTab === 'eye_side' ? 'surgery-eye-side' : 'surgery-value'">{{ activeTabLabel }} <span class="required">*</span></label>
                <select v-if="activeTab === 'eye_side'" id="surgery-eye-side" v-model="form.value" class="input" :class="{ 'input-invalid': fieldErrors.value }" :disabled="readOnly" required>
                  <option value="" disabled>Select eye side</option><option value="both eye">Both eyes</option><option value="right eye">Right eye</option><option value="left eye">Left eye</option>
                </select>
                <input v-else id="surgery-value" v-model.trim="form.value" class="input" :class="{ 'input-invalid': fieldErrors.value }" type="text" maxlength="255" :readonly="readOnly" required />
                <small v-if="fieldErrors.value" class="field-error" role="alert">{{ fieldErrors.value }}</small>
                <small v-else-if="activeTab === 'eye_side'" class="field-hint">Select both eyes, right eye, or left eye.</small>
              </div>
              <div class="field">
                <label for="surgery-order">Display order</label>
                <input id="surgery-order" v-model.number="form.display_order" class="input" :class="{ 'input-invalid': fieldErrors.display_order }" type="number" min="0" max="65535" :readonly="readOnly" />
                <small v-if="fieldErrors.display_order" class="field-error" role="alert">{{ fieldErrors.display_order }}</small>
              </div>
              <label v-if="editingAdvice && !readOnly" class="active-option"><input v-model="form.is_active" type="checkbox" /> <span>Advice is active</span></label>
              <div v-if="readOnly" class="field"><span class="field-label">Status</span><span class="status-pill" :class="form.is_active ? 'status-active' : 'status-inactive'">{{ form.is_active ? 'Active' : 'Inactive' }}</span></div>
            </div>
            <footer class="dialog-actions">
              <button class="btn btn-outline" type="button" :disabled="saving" @click="closeDialog">{{ readOnly ? 'Close' : 'Cancel' }}</button>
              <button v-if="!readOnly" class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? 'Saving...' : editingAdvice ? 'Save Changes' : 'Create ' + activeTabLabel }}</button>
            </footer>
          </form>
        </section>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="pendingDeleteAdvice" class="swal-backdrop" @click.self="closeDeleteModal">
        <section class="swal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-advice-title" aria-describedby="delete-advice-message">
          <div class="swal-warning-icon" aria-hidden="true"><span>!</span></div><h2 id="delete-advice-title">Delete {{ activeTabLabel.toLowerCase() }}?</h2>
          <p id="delete-advice-message">Delete “{{ displayValue(pendingDeleteAdvice.value) }}”? This action cannot be undone.</p>
          <div class="swal-actions"><button class="swal-cancel" type="button" :disabled="deletingAdvice" @click="closeDeleteModal">Cancel</button>
            <button class="swal-confirm" type="button" :disabled="deletingAdvice" @click="confirmDeleteAdvice">{{ deletingAdvice ? 'Deleting...' : 'Yes, delete it' }}</button></div>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Eye, Pencil, Plus, Search, Stethoscope, Trash2, X } from '@lucide/vue'
import api from '../api/axios'

const advices = ref([])
const loading = ref(true)
const saving = ref(false)
const deletingAdvice = ref(false)
const pageError = ref('')
const search = ref('')
const activeTab = ref('surgery_advice')
const dialogOpen = ref(false)
const dialogMode = ref('create')
const editingAdvice = ref(null)
const fieldErrors = ref({})
const pendingDeleteAdvice = ref(null)
const form = reactive({ value: '', display_order: 0, is_active: true })

const tabs = computed(() => [
  { key: 'surgery_advice', label: 'Surgery Advice', count: advices.value.length },
  { key: 'eye_side', label: 'Eye Side', count: advices.value.filter((item) => item.option_type === 'eye_side').length },
  { key: 'anesthesia', label: 'Anesthesia', count: advices.value.filter((item) => item.option_type === 'anesthesia').length },
])
const activeTabLabel = computed(() => tabs.value.find((tab) => tab.key === activeTab.value)?.label || 'Surgery Advice')
const filteredAdvices = computed(() => {
  const query = search.value.trim().toLowerCase()
  return advices.value.filter((item) => {
    if (item.option_type !== activeTab.value) return false
    return [item.value, displayValue(item.value)]
      .some((value) => String(value || '').toLowerCase().includes(query))
  })
})
const readOnly = computed(() => dialogMode.value === 'view')
const dialogTitle = computed(() => readOnly.value ? 'View ' + activeTabLabel.value : editingAdvice.value ? 'Edit ' + activeTabLabel.value : 'Create ' + activeTabLabel.value)
const dialogDescription = computed(() => readOnly.value ? 'Review this ' + activeTabLabel.value.toLowerCase() + ' option.' : editingAdvice.value ? 'Update this ' + activeTabLabel.value.toLowerCase() + ' option.' : 'Add a value to the ' + activeTabLabel.value.toLowerCase() + ' catalog.')

function displayValue(value) {
  if (activeTab.value === 'eye_side') return ({ 'both eye': 'Both eyes', 'right eye': 'Right eye', 'left eye': 'Left eye' })[value] || value
  return value
}

async function loadAdvices() {
  loading.value = true
  pageError.value = ''
  try {
    const response = await api.get('/admin/surgery-advices')
    advices.value = response.data.data || []
  } catch (error) {
    const status = error.response?.status
    pageError.value = status === 401 ? 'Your session has expired. Sign in again and reload this page.'
      : status === 403 ? 'Your account is not authorized to manage surgery advice.'
        : status ? 'Surgery advice could not be loaded (HTTP ' + status + '). Select Try again.'
          : 'The API did not respond. Check that Laravel is running, then select Try again.'
  } finally { loading.value = false }
}

function resetForm() {
  Object.assign(form, { value: '', display_order: filteredAdvices.value.length, is_active: true })
}

async function openDialog(item = null, mode = 'create') {
  dialogMode.value = mode
  editingAdvice.value = null
  fieldErrors.value = {}
  resetForm()
  if (item) {
    try {
      const response = await api.get('/admin/surgery-advices/' + item.id)
      editingAdvice.value = response.data.data
      Object.assign(form, { value: response.data.data.value, display_order: response.data.data.display_order, is_active: response.data.data.is_active })
    } catch {
      toast.error('The surgery advice could not be loaded.')
      return
    }
  }
  dialogOpen.value = true
}

function closeDialog() { if (!saving.value) dialogOpen.value = false }

async function saveAdvice() {
  fieldErrors.value = {}
  saving.value = true
  try {
    const payload = { option_type: editingAdvice.value?.option_type || activeTab.value, value: form.value, display_order: form.display_order, is_active: form.is_active }
    if (editingAdvice.value) {
      await api.put('/admin/surgery-advices/' + editingAdvice.value.id, payload)
      toast.success(activeTabLabel.value + ' updated successfully.')
    } else {
      await api.post('/admin/surgery-advices', payload)
      toast.success(activeTabLabel.value + ' created successfully.')
    }
    dialogOpen.value = false
    await loadAdvices()
  } catch (error) {
    const response = error.response?.data
    if (response?.errors) fieldErrors.value = Object.fromEntries(Object.entries(response.errors).map(([key, messages]) => [key.split('.')[0], messages[0]]))
    else toast.error(response?.message || 'The ' + activeTabLabel.value.toLowerCase() + ' could not be saved.')
  } finally { saving.value = false }
}

function deleteAdvice(item) { pendingDeleteAdvice.value = item }
function closeDeleteModal() { if (!deletingAdvice.value) pendingDeleteAdvice.value = null }
async function confirmDeleteAdvice() {
  if (!pendingDeleteAdvice.value || deletingAdvice.value) return
  deletingAdvice.value = true
  try {
    await api.delete('/admin/surgery-advices/' + pendingDeleteAdvice.value.id)
    pendingDeleteAdvice.value = null
    toast.success(activeTabLabel.value + ' deleted successfully.')
    await loadAdvices()
  } catch (error) {
    toast.error(error.response?.data?.message || 'The surgery advice could not be deleted.')
  } finally { deletingAdvice.value = false }
}

onMounted(loadAdvices)
</script>

<style scoped>
.options-card { overflow: hidden; }
.options-table { min-width: 1080px; }
.option-tabs { display: flex; width: fit-content; max-width: 100%; gap: 4px; margin: 18px 0; padding: 5px; overflow-x: auto; border: 1px solid var(--border); border-radius: 14px; background: white; }
.option-tab { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 8px; padding: 10px 14px; border: 0; border-radius: 10px; background: transparent; color: var(--muted); font-size: 13px; font-weight: 600; cursor: pointer; }
.option-tab span { display: inline-grid; min-width: 22px; height: 22px; place-items: center; padding: 0 6px; border-radius: 999px; background: #eef2ff; color: #4f46e5; font-size: 11px; }
.option-tab.active { background: #eef2ff; color: #4f46e5; }
.actions-heading { text-align: right; }
.option-total { color: var(--muted); font-size: 12px; }
.option-actions { display: flex; justify-content: flex-end; align-items: center; gap: 6px; }
.danger-action { color: #dc2626; }
.required { color: #dc2626; font-weight: 800; }
.input-invalid { border-color: #dc2626; }
.field-error { display: block; margin-top: 6px; color: #dc2626; font-size: 12px; }
.active-option { display: flex; align-items: center; gap: 8px; min-height: 42px; color: var(--text); font-size: 13px; }
.anesthesia-field { display: flex; flex-wrap: wrap; gap: 14px 24px; margin: 0; padding: 0; border: 0; }
.anesthesia-field legend { width: 100%; margin-bottom: 8px; color: var(--text); font-size: 13px; font-weight: 600; }
.choice { display: flex; align-items: center; gap: 8px; color: var(--text); font-size: 13px; }
.choice input { accent-color: var(--primary); }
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
.advice-dialog { display: flex; flex-direction: column; width: min(560px, 100%); max-height: min(700px, calc(100vh - 48px)); overflow: hidden; }
.advice-dialog > form { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: hidden; }
.dialog-head { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 20px 22px; border-bottom: 1px solid var(--border); }
.dialog-head h2 { margin: 0; color: var(--text); font-size: 18px; }
.dialog-head p { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.dialog-head .icon-btn { flex: 0 0 auto; }
.dialog-body { display: grid; flex: 1; gap: 16px; min-height: 0; overflow-y: auto; padding: 20px 22px; }
.dialog-actions { display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 15px 22px; border-top: 1px solid var(--border); background: white; }
</style>
