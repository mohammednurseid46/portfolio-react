const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '')

async function get(path) {
  const response = await fetch(`${API_URL}${path}`, { cache: 'no-store' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message
    throw new Error(message || `Request failed (${response.status})`)
  }
  return response.json()
}

export const fetchProfile = () => get('/profile')
export const fetchRoles = () => get('/roles')
export const fetchStats = () => get('/stats')
export const fetchSkills = () => get('/skills')
export const fetchServices = () => get('/services')
export const fetchProjects = () => get('/projects')
