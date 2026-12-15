import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const LeaveApi = createApi({
  reducerPath: "LeaveApi",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers) => {
      const token = localStorage.getItem("token");
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return headers;
    },
  }),
  keepUnusedDataFor: 0,
  refetchOnFocus: true,
  tagTypes: ["LeaveApi"],
  endpoints: (builder) => {
    return {
      getLeaves: builder.query({
        query: (status) => ({
          url: "/employeeleavefilterbystatus",
          method: "POST",
          body: { status },
        }),
        providesTags: ["LeaveApi"],
      }),
      getLeavesByDate: builder.query({
        query: (date) => ({
          url: "/employeeleavefilter",
          method: "POST",
          body: { date },
        }),
        providesTags: ["LeaveApi"],
      }),
      getLeaveSummary: builder.query({
        query: () => ({
          url: "/employeeleave/summary",
          method: "GET",
        }),
        providesTags: ["LeaveApi"],
      }),
      addUser: builder.mutation({
        query: (userData) => {
          return {
            url: "/employeeleave",
            method: "POST",
            body: userData,
          };
        },
        invalidatesTags: ["LeaveApi"],
      }),
      deleteUser: builder.mutation({
        query: (id) => {
          return {
            url: `/candidates/${id}`,
            method: "DELETE",
          };
        },
        invalidatesTags: ["LeaveApi"],
      }),
      updateUser: builder.mutation({
        query: ({ idd, body }) => {
          return {
            url: `/employeeleave/${idd}`,
            method: "PUT",
            body: body,
          };
        },
        invalidatesTags: ["LeaveApi"],
      }),
    };
  },
});

export const {
  useGetLeavesQuery,
  useAddUserMutation,
  useDeleteUserMutation,
  useUpdateUserMutation,
  useGetLeavesByDateQuery,
  useGetLeaveSummaryQuery,
} = LeaveApi;
