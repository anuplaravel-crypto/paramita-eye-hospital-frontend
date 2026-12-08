<template>
  <aside class="sidebar" :class="{ open }">
    <div class="brand">
      <div class="brand-logo"><Eye :size="24" /></div>
      <div>
        <div class="brand-name">Paramita</div>
        <div class="brand-sub">Eye Hospital</div>
      </div>
    </div>

    <div class="nav-label">Main Menu</div>
    <nav>
      <router-link
        v-for="item in mainMenu"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        @click="$emit('close')"
      >
        <component :is="item.icon" :size="19" />
        {{ item.label }}
        <span v-if="item.badge" class="nav-badge">{{ item.badge }}</span>
      </router-link>
    </nav>

    <div v-if="manageMenu.length" class="nav-label">Management</div>
    <nav v-if="manageMenu.length">
      <router-link
        v-for="item in manageMenu"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        @click="$emit('close')"
      >
        <component :is="item.icon" :size="19" />
        {{ item.label }}
      </router-link>
    </nav>

    <div v-if="auth.roleKey === 'admin'" class="nav-label">System</div>
    <nav v-if="auth.roleKey === 'admin'">
      <router-link to="/admin/roles" class="nav-item" @click="$emit('close')">
        <Shield :size="19" /> Roles & Permissions
      </router-link>
      <button class="nav-item" style="width: 100%" @click="toast.info('Settings coming soon!')">
        <Settings :size="19" /> Settings
      </button>
      <router-link to="/admin/reports" class="nav-item" @click="$emit('close')">
        <FileText :size="19" /> Reports
      </router-link>
    </nav>

    <div class="sidebar-foot">
      <div class="help-card">
        <h5>🏥 Reception Desk</h5>
        <p>Helpline: +880 1711-000000<br />Sat–Thu · 8:00 AM – 9:00 PM</p>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { toast } from 'vue-sonner'
import { computed } from 'vue'
import { useAuthStore } from '../../stores/auth'
import {
  Eye, LayoutDashboard, CalendarDays, Stethoscope, UserRound, UserPlus,
  Settings, FileText, Shield, BadgeDollarSign, HandCoins,
  Pill, FlaskConical,
} from '@lucide/vue'

defineProps({
  open: { type: Boolean, default: false },
})
defineEmits(['close'])

const auth = useAuthStore()

const mainMenu = computed(() => {
  if (auth.roleKey === 'staff') {
    return [{ to: '/staff/appointments', label: 'Appointments', icon: CalendarDays }]
  }

  if (['technician', 'technishian', 'optometrist'].includes(auth.roleKey)) {
    return [
      { to: '/optometrist/investigation-tasks', label: 'My Investigation Tasks', icon: FlaskConical },
      { to: '/optometrist/commissions', label: 'My Commissions', icon: HandCoins },
    ]
  }

  if (auth.roleKey === 'doctor') {
    return [
      { to: '/doctor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/doctor/my-appointments', label: 'My Appointments', icon: CalendarDays },
    ]
  }

  return [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays, badge: 6 },
  ]
})

const manageMenu = computed(() => auth.roleKey !== 'admin' ? [] : [
  { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/admin/staff', label: 'Staff', icon: UserRound },
  { to: '/admin/users', label: 'Users', icon: UserPlus },
  { to: '/admin/investigations', label: 'Investigations', icon: FileText },
  { to: '/admin/complaints', label: 'Complaints', icon: FileText },
  { to: '/admin/diagnoses', label: 'Diagnoses', icon: Stethoscope },
  { to: '/admin/visual-acuity-options', label: 'Visual Acuity Options', icon: Eye },
  { to: '/admin/surgery-advices', label: 'Surgery Advice', icon: Stethoscope },
  { to: '/admin/dosages', label: 'Dosages', icon: Pill },
  { to: '/admin/prescription-instruction-options', label: 'Prescription Options', icon: FileText },
  { to: '/admin/print-header-settings', label: 'Print Header Settings', icon: FileText },
  { to: '/admin/medicines', label: 'Medicines', icon: FileText },
  { to: '/admin/investigation-receipts', label: 'Investigation Receipts', icon: FileText },
  { to: '/admin/optometrist-commission-rates', label: 'Optometrist Commission Rates', icon: BadgeDollarSign },
  { to: '/admin/optometrist-commissions', label: 'Optometrist Commissions', icon: HandCoins },
])
</script>
