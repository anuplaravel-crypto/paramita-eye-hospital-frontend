import { createRouter, createWebHistory } from 'vue-router'
import { toast } from 'vue-sonner'
import { useAuthStore } from '../stores/auth'

const routes = [
  /* Shared login page and API endpoint for all roles. */
  { path: '/login', name: 'login', component: () => import('../pages/Login.vue'), meta: { public: true } },

  { path: '/', redirect: '/admin/dashboard' },

  /* Admin panel */
  {
    path: '/admin',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { roles: ['admin'] },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', name: 'admin.dashboard', component: () => import('../pages/Dashboard.vue'), meta: { title: 'Dashboard' } },
      { path: 'appointments', name: 'admin.appointments', component: () => import('../pages/Appointments.vue'), meta: { title: 'Appointments' } },
      { path: 'doctors', name: 'admin.doctors', component: () => import('../pages/Doctors.vue'), meta: { title: 'Doctors' } },
      { path: 'staff', name: 'admin.staff', component: () => import('../pages/Staff.vue'), meta: { title: 'Staff' } },
      { path: 'users', name: 'admin.users', component: () => import('../pages/Users.vue'), meta: { title: 'User Management' } },
      { path: 'patients', redirect: '/admin/appointments' },
      { path: 'roles', name: 'admin.roles', component: () => import('../pages/Roles.vue'), meta: { title: 'Roles & Permissions' } },
      { path: 'investigations', name: 'admin.investigations', component: () => import('../pages/Investigations.vue'), meta: { title: 'Investigations' } },
      { path: 'complaints', name: 'admin.complaints', component: () => import('../pages/Complaints.vue'), meta: { title: 'Complaints' } },
      { path: 'diagnoses', name: 'admin.diagnoses', component: () => import('../pages/Diagnoses.vue'), meta: { title: 'Diagnoses' } },
      { path: 'visual-acuity-options', name: 'admin.visual-acuity-options', component: () => import('../pages/VisualAcuityOptions.vue'), meta: { title: 'Visual Acuity Options' } },
      { path: 'surgery-advices', name: 'admin.surgery-advices', component: () => import('../pages/SurgeryAdvices.vue'), meta: { title: 'Surgery Advice' } },
      { path: 'dosages', name: 'admin.dosages', component: () => import('../pages/Dosages.vue'), meta: { title: 'Dosages' } },
      { path: 'prescription-instruction-options', name: 'admin.prescription-instruction-options', component: () => import('../pages/PrescriptionInstructionOptions.vue'), meta: { title: 'Prescription Instruction Options' } },
      { path: 'print-header-settings', name: 'admin.print-header-settings', component: () => import('../pages/PrintHeaderSettings.vue'), meta: { title: 'Print Header Settings' } },
      { path: 'medicines', name: 'admin.medicines', component: () => import('../pages/Medicines.vue'), meta: { title: 'Medicines' } },
      { path: 'investigation-receipts', name: 'admin.investigation-receipts', component: () => import('../pages/InvestigationReceipts.vue'), meta: { title: 'Investigation Receipts' } },
      { path: 'reports', name: 'admin.reports', component: () => import('../pages/InvestigationReports.vue'), meta: { title: 'Investigation Reports' } },
      { path: 'optometrist-commission-rates', name: 'admin.optometrist-commission-rates', component: () => import('../pages/TechnicianCommissionRates.vue'), meta: { title: 'Optometrist Commission Rates' } },
      { path: 'optometrist-commissions', name: 'admin.optometrist-commissions', component: () => import('../pages/TechnicianCommissions.vue'), meta: { title: 'Optometrist Commissions' } },
    ],
  },

  {
    path: '/staff',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { roles: ['staff'] },
    children: [
      { path: '', redirect: '/staff/appointments' },
      { path: 'dashboard', redirect: '/staff/appointments' },
      { path: 'appointments', name: 'staff.appointments', component: () => import('../pages/Appointments.vue'), meta: { title: 'Appointments' } },
    ],
  },

  {
    path: '/optometrist',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { roles: ['optometrist'] },
    children: [
      { path: '', redirect: '/optometrist/investigation-tasks' },
      { path: 'investigation-tasks', name: 'optometrist.investigation-tasks', component: () => import('../pages/TechnicianInvestigationTasks.vue'), meta: { title: 'My Investigation Tasks' } },
      { path: 'commissions', name: 'optometrist.commissions', component: () => import('../pages/TechnicianCommissions.vue'), meta: { title: 'My Commissions' } },
    ],
  },

  {
    path: '/doctor',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { roles: ['doctor'] },
    children: [
      { path: '', redirect: '/doctor/dashboard' },
      { path: 'dashboard', name: 'doctor.dashboard', component: () => import('../pages/DoctorDashboard.vue'), meta: { title: 'Doctor Dashboard' } },
      { path: 'my-appointments', name: 'doctor.appointments', component: () => import('../pages/DoctorAppointments.vue'), meta: { title: 'My Appointments' } },
      { path: 'my-appointments/:serialNumber', name: 'doctor.appointment', component: () => import('../pages/DoctorAppointment.vue'), meta: { title: 'Appointment Details' } },
      { path: 'my-appointments/:serialNumber/investigations', name: 'doctor.appointment.investigations', component: () => import('../pages/DoctorAppointment.vue'), meta: { title: 'Investigation Order' } },
    ],
  },

  {
    path: '/dashboard',
    name: 'role.dashboard',
    component: () => import('../pages/Placeholder.vue'),
    meta: { title: 'Dashboard' },
    beforeEnter: () => {
      const auth = useAuthStore()
      return auth.roleKey === 'optometrist' ? auth.homePath : true
    },
  },

  { path: '/:pathMatch(.*)*', redirect: () => '/login' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const auth = useAuthStore()

  // Login pages are public.
  if (to.meta.public) {
    // Redirect authenticated users to their own panels.
    if (auth.isAuthenticated) {
      return { path: auth.homePath }
    }
    document.title = 'Login — Paramita Eye Hospital'
    return true
  }

  // Require authentication for protected pages.
  if (!auth.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  // Prevent users from entering a panel assigned to another role.
  if (to.meta.roles && !auth.hasRole(...to.meta.roles)) {
    toast.error('You do not have permission to access this panel', {
      description: `Your role is ${auth.role}. Redirecting you to your panel.`,
    })
    return { path: auth.homePath }
  }

  // Check page-level permissions.
  if (to.meta.permissions?.length && !auth.can(...to.meta.permissions)) {
    toast.error('You do not have permission to perform this action.')
    return { path: auth.homePath }
  }

  if (to.meta.title) document.title = `${to.meta.title} — Paramita Eye Hospital`
})

export default router
