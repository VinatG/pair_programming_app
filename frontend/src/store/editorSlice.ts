import { createSlice, PayloadAction } from '@reduxjs/toolkit'

type EditorState = {
  code: string
  suggestion: string
  wsStatus: 'disconnected' | 'connecting' | 'connected'
  version: number
}

const initialState: EditorState = {
  code: '',
  suggestion: '',
  wsStatus: 'disconnected',
  version: 0,
}

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    setCode(state, action: PayloadAction<string>) {
      state.code = action.payload
    },
    setSuggestion(state, action: PayloadAction<string>) {
      state.suggestion = action.payload
    },
    setWsStatus(state, action: PayloadAction<EditorState['wsStatus']>) {
      state.wsStatus = action.payload
    },
    applyRemoteUpdate(state, action: PayloadAction<{ code: string; version: number }>) {
      // last-write-wins
      state.code = action.payload.code
      state.version = action.payload.version
    },
    setVersion(state, action: PayloadAction<number>) {
      state.version = action.payload
    },
  },
})

export const { setCode, setSuggestion, setWsStatus, applyRemoteUpdate, setVersion } = editorSlice.actions
export default editorSlice.reducer
