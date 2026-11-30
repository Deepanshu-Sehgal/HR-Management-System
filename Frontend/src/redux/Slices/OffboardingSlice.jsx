import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/offboarding`;

export const fetchOffboardings = createAsyncThunk("offboarding/fetchAll", async () => {
  const res = await axios.get(URL);
  return res.data;
});

export const fetchOffboardingStats = createAsyncThunk("offboarding/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createOffboarding = createAsyncThunk(
  "offboarding/create",
  async (data) => {
    const res = await axios.post(URL, data);
    return res.data.offboarding;
  }
);

export const updateOffboardingTask = createAsyncThunk(
  "offboarding/updateTask",
  async ({ id, taskId, data }) => {
    const res = await axios.patch(`${URL}/${id}/tasks/${taskId}`, data);
    return res.data.offboarding;
  }
);

export const addOffboardingTask = createAsyncThunk(
  "offboarding/addTask",
  async ({ id, data }) => {
    const res = await axios.post(`${URL}/${id}/tasks`, data);
    return res.data.offboarding;
  }
);

export const deleteOffboarding = createAsyncThunk(
  "offboarding/delete",
  async (id) => {
    await axios.delete(`${URL}/${id}`);
    return id;
  }
);

export const runOffboardingReminderSweep = createAsyncThunk(
  "offboarding/runReminderSweep",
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

function replace(state, o) {
  const i = state.items.findIndex((x) => x._id === o._id);
  if (i !== -1) state.items[i] = o;
  else state.items.unshift(o);
}

const OffboardingSlice = createSlice({
  name: "offboarding",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchOffboardings.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchOffboardings.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchOffboardings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchOffboardingStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createOffboarding.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(updateOffboardingTask.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(addOffboardingTask.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteOffboarding.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      })
      .addCase(runOffboardingReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runOffboardingReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runOffboardingReminderSweep.rejected, (state) => {
        state.working = false;
      });
  },
});

export default OffboardingSlice.reducer;
