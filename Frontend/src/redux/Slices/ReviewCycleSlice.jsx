import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/review-cycles`;

export const fetchCycles = createAsyncThunk("reviewCycle/fetchCycles", async () => {
  const res = await axios.get(`${URL}/cycles`);
  return res.data;
});

export const fetchReviewStats = createAsyncThunk("reviewCycle/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createCycle = createAsyncThunk("reviewCycle/createCycle", async (data) => {
  const res = await axios.post(`${URL}/cycles`, data);
  return res.data;
});

export const launchCycle = createAsyncThunk("reviewCycle/launch", async (id) => {
  const res = await axios.patch(`${URL}/cycles/${id}/launch`);
  return res.data.cycle;
});

export const closeCycle = createAsyncThunk("reviewCycle/close", async (id) => {
  const res = await axios.patch(`${URL}/cycles/${id}/close`);
  return res.data.cycle;
});

export const deleteCycle = createAsyncThunk("reviewCycle/deleteCycle", async (id) => {
  await axios.delete(`${URL}/cycles/${id}`);
  return id;
});

export const fetchReviewTasks = createAsyncThunk(
  "reviewCycle/fetchTasks",
  async (cycleId) => {
    const res = await axios.get(`${URL}/tasks`, { params: { cycleId } });
    return res.data;
  }
);

export const updateReviewTask = createAsyncThunk(
  "reviewCycle/updateTask",
  async ({ id, data }) => {
    const res = await axios.patch(`${URL}/tasks/${id}`, data);
    return res.data.task;
  }
);

export const runReviewReminderSweep = createAsyncThunk(
  "reviewCycle/runSweep",
  async () => {
    const res = await axios.post(`${URL}/run-reminder-sweep`);
    return res.data;
  }
);

const initialState = {
  cycles: [],
  tasks: [],
  stats: null,
  loading: false,
  working: false,
  error: null,
};

const ReviewCycleSlice = createSlice({
  name: "reviewCycle",
  initialState,
  reducers: {
    clearTasks(state) {
      state.tasks = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCycles.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCycles.fulfilled, (state, action) => {
        state.loading = false;
        state.cycles = action.payload;
      })
      .addCase(fetchCycles.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchReviewStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(fetchReviewTasks.fulfilled, (state, action) => {
        state.tasks = action.payload;
      })
      .addCase(updateReviewTask.fulfilled, (state, action) => {
        const i = state.tasks.findIndex((t) => t._id === action.payload._id);
        if (i !== -1) state.tasks[i] = action.payload;
      })
      .addCase(deleteCycle.fulfilled, (state, action) => {
        state.cycles = state.cycles.filter((c) => c._id !== action.payload);
      })
      .addCase(runReviewReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runReviewReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runReviewReminderSweep.rejected, (state) => {
        state.working = false;
      })
      .addCase(createCycle.pending, (state) => {
        state.working = true;
      })
      .addCase(createCycle.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(createCycle.rejected, (state) => {
        state.working = false;
      });
  },
});

export const { clearTasks } = ReviewCycleSlice.actions;
export default ReviewCycleSlice.reducer;
