import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/trainings`;

export const fetchTrainings = createAsyncThunk("training/fetchAll", async () => {
  const res = await axios.get(URL);
  return res.data;
});

export const fetchTrainingStats = createAsyncThunk("training/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createTraining = createAsyncThunk("training/create", async (data) => {
  const res = await axios.post(URL, data);
  return res.data.training;
});

export const assignAllTrainings = createAsyncThunk(
  "training/assignAll",
  async (data) => {
    const res = await axios.post(`${URL}/assign-all`, data);
    return res.data;
  }
);

export const updateTrainingStatus = createAsyncThunk(
  "training/updateStatus",
  async ({ id, data }) => {
    const res = await axios.patch(`${URL}/${id}/status`, data);
    return res.data.training;
  }
);

export const renewTraining = createAsyncThunk(
  "training/renew",
  async ({ id, dueDate }) => {
    const res = await axios.patch(`${URL}/${id}/renew`, { dueDate });
    return res.data.training;
  }
);

export const deleteTraining = createAsyncThunk("training/delete", async (id) => {
  await axios.delete(`${URL}/${id}`);
  return id;
});

export const runTrainingReminderSweep = createAsyncThunk(
  "training/runReminderSweep",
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

function replace(state, t) {
  const i = state.items.findIndex((x) => x._id === t._id);
  if (i !== -1) state.items[i] = t;
  else state.items.unshift(t);
}

const TrainingSlice = createSlice({
  name: "training",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTrainings.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchTrainings.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchTrainings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchTrainingStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createTraining.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(updateTrainingStatus.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(renewTraining.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteTraining.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      })
      .addCase(runTrainingReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runTrainingReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runTrainingReminderSweep.rejected, (state) => {
        state.working = false;
      })
      .addCase(assignAllTrainings.pending, (state) => {
        state.working = true;
      })
      .addCase(assignAllTrainings.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(assignAllTrainings.rejected, (state) => {
        state.working = false;
      });
  },
});

export default TrainingSlice.reducer;
