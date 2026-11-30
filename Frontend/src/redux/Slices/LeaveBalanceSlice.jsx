import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/leave-balances`;

export const fetchLeaveBalances = createAsyncThunk(
  "leaveBalance/fetchAll",
  async () => {
    const res = await axios.get(URL);
    return res.data;
  }
);

export const fetchLeaveBalanceStats = createAsyncThunk(
  "leaveBalance/stats",
  async () => {
    const res = await axios.get(`${URL}/stats`);
    return res.data;
  }
);

export const createLeaveBalance = createAsyncThunk(
  "leaveBalance/create",
  async (data) => {
    const res = await axios.post(URL, data);
    return res.data.balance;
  }
);

export const initAllLeaveBalances = createAsyncThunk(
  "leaveBalance/initAll",
  async () => {
    const res = await axios.post(`${URL}/init-all`);
    return res.data;
  }
);

export const adjustLeaveBalance = createAsyncThunk(
  "leaveBalance/adjust",
  async ({ id, type, delta, note }) => {
    const res = await axios.patch(`${URL}/${id}/adjust`, { type, delta, note });
    return res.data.balance;
  }
);

export const runLeaveAccrual = createAsyncThunk(
  "leaveBalance/runAccrual",
  async () => {
    const res = await axios.post(`${URL}/run-accrual`);
    return res.data;
  }
);

export const deleteLeaveBalance = createAsyncThunk(
  "leaveBalance/delete",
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

function replace(state, b) {
  const i = state.items.findIndex((x) => x._id === b._id);
  if (i !== -1) state.items[i] = b;
  else state.items.unshift(b);
}

const LeaveBalanceSlice = createSlice({
  name: "leaveBalance",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaveBalances.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchLeaveBalances.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchLeaveBalances.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchLeaveBalanceStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createLeaveBalance.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(adjustLeaveBalance.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(runLeaveAccrual.pending, (state) => {
        state.working = true;
      })
      .addCase(runLeaveAccrual.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runLeaveAccrual.rejected, (state) => {
        state.working = false;
      })
      .addCase(deleteLeaveBalance.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      });
  },
});

export default LeaveBalanceSlice.reducer;
