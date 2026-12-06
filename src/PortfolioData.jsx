import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  fetchProfile, fetchProjects, fetchRoles, fetchServices, fetchSkills, fetchStats,
} from './api'
import {
  aboutSkills as fallbackAboutSkills,
  profile as fallbackProfile,
  projects as fallbackProjects,
  roles as fallbackRoles,
  services as fallbackServices,
  skills as fallbackSkills,
  stats as fallbackStats,
} from './data'
import { aboutSkillTitles } from './constants'

const PortfolioDataContext = createContext(null)

const fallbackData = {
  profile: { ...fallbackProfile },
  roles: fallbackRoles,
  stats: fallbackStats,
  skills: fallbackSkills,
  aboutSkills: fallbackAboutSkills,
  services: fallbackServices,
  projects: fallbackProjects,
}

const emptyData = {
  profile: {},
  roles: [],
  stats: [],
  skills: [],
  aboutSkills: [],
  services: [],
  projects: [],
}

const byPosition = (items) => [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))

function mapProfile(profile) {
  return {
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    phoneLabel: profile.phoneLabel || profile.phone,
    linkedin: profile.links?.linkedin || '',
    github: profile.links?.github || '',
    tagline: profile.tagline,
    intro: profile.intro,
  }
}

function mapSkill(skill) {
  return { ...skill, desc: skill.desc ?? skill.description ?? '', position: skill.position ?? skill.order ?? 0 }
}

function mapService(service) {
  return { ...service, desc: service.desc ?? service.description ?? '', position: service.position ?? service.order ?? 0 }
}

function mapProject(project) {
  return {
    ...project,
    desc: project.desc ?? project.description ?? '',
    position: project.position ?? project.order ?? 0,
    tags: Array.isArray(project.tags) ? project.tags : [],
    features: Array.isArray(project.features) ? project.features : [],
    featured: Boolean(project.featured),
  }
}

function mapStats(stats) {
  return [
    { value: stats.projects, suffix: '', label: 'Projects shipped' },
    { value: stats.skills, suffix: '', label: 'Technologies' },
    { value: stats.services, suffix: '', label: 'Services offered' },
  ]
}

async function loadPortfolioData() {
  const [profile, roles, stats, skills, services, projects] = await Promise.all([
    fetchProfile(), fetchRoles(), fetchStats(), fetchSkills(), fetchServices(), fetchProjects(),
  ])
  const orderedSkills = byPosition(skills.map(mapSkill))
  return {
    profile: mapProfile(profile),
    roles: Array.isArray(roles) ? roles : [],
    stats: mapStats(stats),
    skills: orderedSkills,
    aboutSkills: aboutSkillTitles.flatMap(title => {
      const skill = orderedSkills.find(item => item.title === title)
      return skill ? [skill.title] : []
    }),
    services: byPosition(services.map(mapService)),
    projects: byPosition(projects.map(mapProject)),
  }
}

export function PortfolioDataProvider({ children }) {
  const [data, setData] = useState(fallbackData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const hasLoaded = useRef(false)
  const warned = useRef(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const nextData = await loadPortfolioData()
      setData(nextData)
      hasLoaded.current = true
      warned.current = false
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : 'Unable to load portfolio data'
      setError(message)
      if (loadError instanceof TypeError) {
        setData(fallbackData)
        if (!warned.current) {
          console.warn('Portfolio API is unreachable; showing src/data.js fallback content.', loadError)
          warned.current = true
        }
      } else if (!hasLoaded.current) {
        setData(emptyData)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const interval = window.setInterval(refresh, 60_000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refresh])

  return (
    <PortfolioDataContext.Provider value={{ ...data, loading, error, refresh }}>
      {children}
    </PortfolioDataContext.Provider>
  )
}

export function usePortfolioData() {
  const data = useContext(PortfolioDataContext)
  if (!data) throw new Error('usePortfolioData must be used inside PortfolioDataProvider')
  return data
}
