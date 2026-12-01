import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/probations`;

export const fetchProbations = createAsyncThunk("probation/fetchAll", async () => {
  const res = await axios.get(URL);
  return res.data;
});

export const fetchProbationStats = createAsyncThunk("probation/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createProbation = createAsyncThunk(
  "probation/create",
  async (data) => {
    const res = await axios.post(URL, data);
    return res.data.probation;
  }
);

export const initAllProbations = createAsyncThunk(
  "probation/initAll",
  async () => {
    const res = await axios.post(`${URL}/init-all`);
    return res.data;
  }
);

export const confirmProbation = createAsyncThunk(
  "probation/confirm",
  async ({ id, note }) => {
    const res = await axios.patch(`${URL}/${id}/confirm`, { note });
    return res.data.probation;
  }
);

export const extendProbation = createAsyncThunk(
  "probation/extend",
  async ({ id, addDays, note }) => {
    const res = await axios.patch(`${URL}/${id}/extend`, { addDays, note });
    return res.data.probation;
  }
);

export const terminateProbation = createAsyncThunk(
  "probation/terminate",
  async ({ id, note }) => {
    const res = await axios.patch(`${URL}/${id}/terminate`, { note });
    return res.data.probation;
  }
);

export const deleteProbation = createAsyncThunk(
  "probation/delete",
  async (id) => {
    await axios.delete(`${URL}/${id}`);
    return id;
  }
);

export const runProbationReminderSweep = createAsyncThunk(
  "probation/runReminderSweep",
  async () => {
    const res = await axios.post(`${URL}/run-reminder-sweep`);
    return res.data;
  }
);

const initialState = {
  items: [],
  stats: null,
  loading: false,
  working: false,
  error: null,
};

function replace(state, p) {
  const i = state.items.findIndex((x) => x._id === p._id);
  if (i !== -1) state.items[i] = p;
  else state.items.unshift(p);
}

const ProbationSlice = createSlice({
  name: "probation",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProbations.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchProbations.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchProbations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchProbationStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createProbation.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(confirmProbation.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(extendProbation.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(terminateProbation.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteProbation.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      })
      .addCase(runProbationReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runProbationReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runProbationReminderSweep.rejected, (state) => {
        state.working = false;
      });
  },
});

export default ProbationSlice.reducer;
