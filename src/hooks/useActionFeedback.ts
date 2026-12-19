import { createContext, useContext } from 'react'

type Feedback = (title: string, target?: 'activity') => void
export const ActionFeedback = createContext<Feedback>(() => {})
export const useActionFeedback = () => useContext(ActionFeedback)
