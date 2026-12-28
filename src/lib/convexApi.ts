import { anyApi } from "convex/server";

export const api = {
  users: {
    syncCurrentUser: anyApi.users.syncCurrentUser,
    getCurrentUser: anyApi.users.getCurrentUser,
    listUsersForAdmin: anyApi.users.listUsersForAdmin,
    setTrustedLender: anyApi.users.setTrustedLender,
  },
  tools: {
    listPublicAvailable: anyApi.tools.listPublicAvailable,
    listAllForMember: anyApi.tools.listAllForMember,
    listMyListings: anyApi.tools.listMyListings,
    createTool: anyApi.tools.createTool,
    updateTool: anyApi.tools.updateTool,
    deleteTool: anyApi.tools.deleteTool,
  },
  loans: {
    requestBorrow: anyApi.loans.requestBorrow,
    updateLoanStatus: anyApi.loans.updateLoanStatus,
    listMyRequests: anyApi.loans.listMyRequests,
    listIncomingRequests: anyApi.loans.listIncomingRequests,
    listAllLoansForAdmin: anyApi.loans.listAllLoansForAdmin,
  },
};
