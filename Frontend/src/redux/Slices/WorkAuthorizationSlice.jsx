import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/work-authorizations`;

export const fetchWorkAuths = createAsyncThunk("workAuth/fetchAll", async () => {
  const res = await axios.get(URL);
  return res.data;
});

export const fetchWorkAuthStats = createAsyncThunk("workAuth/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createWorkAuth = createAsyncThunk("workAuth/create", async (data) => {
  const res = await axios.post(URL, data);
  return res.data.doc;
});

export const renewWorkAuth = createAsyncThunk(
  "workAuth/renew",
  async ({ id, data }) => {
    const res = await axios.patch(`${URL}/${id}/renew`, data);
    return res.data.doc;
  }
);

export const cancelWorkAuth = createAsyncThunk("workAuth/cancel", async ({ id }) => {
  const res = await axios.patch(`${URL}/${id}/cancel`, {});
  return res.data.doc;
});

export const deleteWorkAuth = createAsyncThunk("workAuth/delete", async (id) => {
  await axios.delete(`${URL}/${id}`);
  return id;
});

export const runWorkAuthReminderSweep = createAsyncThunk(
  "workAuth/runReminderSweep",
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

function replace(state, d) {
  const i = state.items.findIndex((x) => x._id === d._id);
  if (i !== -1) state.items[i] = d;
  else state.items.unshift(d);
}

const WorkAuthorizationSlice = createSlice({
  name: "workAuth",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkAuths.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchWorkAuths.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchWorkAuths.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchWorkAuthStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createWorkAuth.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(renewWorkAuth.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(cancelWorkAuth.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteWorkAuth.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      })
      .addCase(runWorkAuthReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runWorkAuthReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runWorkAuthReminderSweep.rejected, (state) => {
        state.working = false;
      });
  },
});

export default WorkAuthorizationSlice.reducer;
