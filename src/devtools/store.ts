import { useState, useEffect } from 'react'
import { Settings, createSession, Session, Message } from './types'
import * as defaults from './defaults'
import * as openai from './openai-node'
import { v4 as uuidv4 } from 'uuid';
import { ThemeMode } from './theme';

// ipc

export const writeStore = (key: string, value: any) => {
    return (window as any).api.invoke('setStoreValue', key, value)
}
export const readStore = (key: string) => {
    return (window as any).api.invoke('getStoreValue', key)
}
export const getVersion = () => {
    return (window as any).api.invoke('getVersion')
}
export const openLink = (link: string) => {
    return (window as any).api.invoke('openLink', link)
}

export const shouldUseDarkColors = (): Promise<boolean> => {
    return api.invoke('shouldUseDarkColors');
};

// setting store

export function getDefaultSettings(): Settings {
    return {
        openaiKey: '',
        apiHost: 'https://api.openai.com',
        showWordCount: false,
        showTokenCount: false,
        theme: ThemeMode.System,
    }
}

export async function readSettings(): Promise<Settings> {
    const setting = await readStore('settings')
    if (!setting) {
        return getDefaultSettings()
    }
    // 兼容早期版本
    if (!setting.apiHost) {
        setting.apiHost = getDefaultSettings().apiHost
    }
    if (setting.showWordCount === undefined) {
        setting.showWordCount = getDefaultSettings().showWordCount
    }
    if (setting.showTokenCount === undefined) {
        setting.showTokenCount = getDefaultSettings().showTokenCount
    }
    if (setting.theme === undefined) {
        setting.theme = getDefaultSettings().theme;
    }
    return setting
}

export async function writeSettings(settings: Settings) {
    if (!settings.apiHost) {
        settings.apiHost = getDefaultSettings().apiHost
    }
    console.log('writeSettings.apiHost', settings.apiHost)
    openai.setHost(settings.apiHost)
    return writeStore('settings', settings)
}

// session store

export async function readSessions(): Promise<Session[]> {
    let sessions = await readStore('chat-sessions')
    if (!sessions) {
        return defaults.sessions
    }
    if (sessions.length === 0) {
        return [createSession()]
    }
    return sessions
}

export async function writeSessions(sessions: Session[]) {
    return writeStore('chat-sessions', sessions)
}

// react hook

export default function useStore() {
    const [version, _setVersion] = useState('unknown')
    useEffect(() => {
        getVersion().then((version: any) => {
            _setVersion(version)
        })
    }, [])

    const [settings, _setSettings] = useState<Settings>(getDefaultSettings())
    const [needSetting, setNeedSetting] = useState(false)
    useEffect(() => {
        readSettings().then((settings) => {
            _setSettings(settings)
            if (settings.openaiKey === '') {
                setNeedSetting(true)
            }
        })
    }, [])
    const setSettings = (settings: Settings) => {
        _setSettings(settings)
        writeSettings(settings)
    }

    const [chatSessions, _setChatSessions] = useState<Session[]>([createSession()])
    const [currentSession, switchCurrentSession] = useState<Session>(chatSessions[0])
    useEffect(() => {
        readSessions().then((sessions: Session[]) => {
            _setChatSessions(sessions)
            switchCurrentSession(sessions[0])
        })
    }, [])
    const setSessions = (sessions: Session[]) => {
        _setChatSessions(sessions)
        writeSessions(sessions)
    }

    const deleteChatSession = (target: Session) => {
        // Find the index of the session being deleted (for smart navigation)
        const targetIndex = chatSessions.findIndex((s) => s.id === target.id)

        // Filter out the target session
        const sessions = chatSessions.filter((s) => s.id !== target.id)

        // Ensure at least one session exists
        if (sessions.length === 0) {
            sessions.push(createSession())
        }

        // Determine which session to switch to
        let newCurrentSession: Session

        // Check if the deleted session was the current session
        const wasCurrentSessionDeleted = target.id === currentSession.id

        if (wasCurrentSessionDeleted) {
            // Current session was deleted - switch to nearest session
            // Prefer the session that was below (next), or above (previous) if it was the last one
            if (targetIndex < sessions.length) {
                // There's a session at the same index (the next session moved up)
                newCurrentSession = sessions[targetIndex]
            } else {
                // Deleted session was last, use the previous session
                newCurrentSession = sessions[sessions.length - 1]
            }
        } else {
            // Current session was not deleted - keep it but update reference
            // This ensures currentSession always references a session that exists in chatSessions
            const found = sessions.find((s) => s.id === currentSession.id)
            newCurrentSession = found || sessions[0] // fallback to first session
        }

        // Update sessions list first
        _setChatSessions(sessions)
        writeSessions(sessions)

        // Then update currentSession (deferred to ensure React state consistency)
        setTimeout(() => {
            switchCurrentSession(newCurrentSession)
        }, 0)
    }
    const updateChatSession = (session: Session) => {
        const sessions = chatSessions.map((s) => {
            if (s.id === session.id) {
                return session
            }
            return s
        })
        setSessions(sessions)
        if (session.id === currentSession.id) {
            switchCurrentSession(session)
        }
    }
    const createChatSession = (session: Session) => {
        const sessions = [...chatSessions, session]
        setSessions(sessions)
        switchCurrentSession(session)
    }
    const createEmptyChatSession = () => {
        createChatSession(createSession())
    }

    const reorderSessions = (fromIndex: number, toIndex: number) => {
        // Create a copy of the sessions array
        const newSessions = [...chatSessions]
        
        // Remove the item from its original position
        const [movedSession] = newSessions.splice(fromIndex, 1)
        
        // Insert it at the new position
        newSessions.splice(toIndex, 0, movedSession)
        
        // Update state and persist
        setSessions(newSessions)
        
        console.log('Sessions reordered:', { fromIndex, toIndex, sessionIds: newSessions.map(s => s.id) })
    }

    const setMessages = (session: Session, messages: Message[]) => {
        updateChatSession({
            ...session,
            messages,
        })
    }

    const [toasts, _setToasts] = useState<{id: string, content: string}[]>([])
    const addToast = (content: string) => {
        const id = uuidv4()
        _setToasts([...toasts, {id, content}])
    }
    const removeToast = (id: string) => {
        _setToasts(toasts.filter((t) => t.id !== id))
    }

    return {
        version,

        settings,
        setSettings,
        needSetting,

        chatSessions,
        createChatSession,
        updateChatSession,
        deleteChatSession,
        createEmptyChatSession,
        reorderSessions,

        currentSession,
        switchCurrentSession,

        toasts,
        addToast,
        removeToast,
    }
}