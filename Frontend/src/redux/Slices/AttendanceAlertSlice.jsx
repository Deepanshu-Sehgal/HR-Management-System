import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/attendance-alerts`;

export const fetchAttendanceAlerts = createAsyncThunk(
  "attendanceAlert/fetchAll",
  async () => {
    const res = await axios.get(URL);
    return res.data;
  }
);

export const fetchAttendanceAlertStats = createAsyncThunk(
  "attendanceAlert/stats",
  async () => {
    const res = await axios.get(`${URL}/stats`);
    return res.data;
  }
);

export const runAttendanceAlertSweep = createAsyncThunk(
  "attendanceAlert/runSweep",
  async () => {
    const res = await axios.post(`${URL}/run-sweep`);
    return res.data;
  }
);

export const acknowledgeAttendanceAlert = createAsyncThunk(
  "attendanceAlert/ack",
  async (id) => {
    const res = await axios.patch(`${URL}/${id}/ack`);
    return res.data.alert;
  }
);

export const resolveAttendanceAlert = createAsyncThunk(
  "attendanceAlert/resolve",
  async (id) => {
    const res = await axios.patch(`${URL}/${id}/resolve`);
    return res.data.alert;
  }
);

export const deleteAttendanceAlert = createAsyncThunk(
  "attendanceAlert/delete",
  async (id) => {
    await axios.delete(`${URL}/${id}`);
    return id;
  }
);

const initialState = {
  items: [],
  stats: null,
  loading: false,
  working: false,
  error: null,
};

function replace(state, a) {
  const i = state.items.findIndex((x) => x._id === a._id);
  if (i !== -1) state.items[i] = a;
}

const AttendanceAlertSlice = createSlice({
  name: "attendanceAlert",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAttendanceAlerts.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAttendanceAlerts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchAttendanceAlerts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchAttendanceAlertStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(runAttendanceAlertSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runAttendanceAlertSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runAttendanceAlertSweep.rejected, (state) => {
        state.working = false;
      })
      .addCase(acknowledgeAttendanceAlert.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(resolveAttendanceAlert.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteAttendanceAlert.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      });
  },
});

export default AttendanceAlertSlice.reducer;
