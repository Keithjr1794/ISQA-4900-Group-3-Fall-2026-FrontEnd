import axios from 'axios'

export const API_URL =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'


export class APIService {
  getAuthHeaders() {
    const access = localStorage.getItem('access')

    return access
      ? { Authorization: `Bearer ${access}` }
      : {}
  }

  // Restaurants
  getRestaurants(params = {}) {
    return axios.get(`${API_URL}/api/restaurants/`, {
      params,
      headers: this.getAuthHeaders(),
    })
  }

  getRestaurant(id) {
    return axios.get(`${API_URL}/api/restaurants/${id}/`, {
      headers: this.getAuthHeaders(),
    })
  }

  addRestaurant(restaurant) {
    return axios.post(
      `${API_URL}/api/restaurants/`,
      restaurant,
      { headers: this.getAuthHeaders() }
    )
  }

  updateRestaurant(id, restaurant) {
    return axios.patch(
      `${API_URL}/api/restaurants/${id}/`,
      restaurant,
      { headers: this.getAuthHeaders() }
    )
  }

  deleteRestaurant(id) {
    return axios.delete(`${API_URL}/api/restaurants/${id}/`, {
      headers: this.getAuthHeaders(),
    })
  }

  // Categories
  getCategories() {
    return axios.get(`${API_URL}/api/categories/`, {
      headers: this.getAuthHeaders(),
    })
  }

  addCategory(category) {
    return axios.post(`${API_URL}/api/categories/`, category, {
      headers: this.getAuthHeaders(),
    })
  }
q
  updateCategory(id, category) {
    return axios.patch(`${API_URL}/api/categories/${id}/`, category, {
      headers: this.getAuthHeaders(),
    })
  }

  // Reviews
  getReviews(restaurantId) {
    return axios.get(`${API_URL}/api/reviews/`, {
      params: restaurantId ? { restaurant: restaurantId } : {},
      headers: this.getAuthHeaders(),
    })
  }

  addReview(review) {
    return axios.post(`${API_URL}/api/reviews/`, review, {
      headers: this.getAuthHeaders(),
    })
  }

  updateReview(id, review) {
    return axios.patch(`${API_URL}/api/reviews/${id}/`, review, {
      headers: this.getAuthHeaders(),
    })
  }

  deleteReview(id) {
    return axios.delete(`${API_URL}/api/reviews/${id}/`, {
      headers: this.getAuthHeaders(),
    })
  }

  getAdminReviews() {
    return axios.get(`${API_URL}/api/admin/reviews/`, {
      headers: this.getAuthHeaders(),
    })
  }

  deleteAdminReview(id) {
    return axios.delete(`${API_URL}/api/admin/reviews/`, {
      params: { id },
      headers: this.getAuthHeaders(),
    })
  }

  // My Places
  getSavedRestaurants() {
    return axios.get(`${API_URL}/api/saved-restaurants/`, {
      headers: this.getAuthHeaders(),
    })
  }

  saveRestaurant(restaurantId, status = 'want_to_visit') {
    return axios.post(
      `${API_URL}/api/saved-restaurants/`,
      {
        restaurant: restaurantId,
        status,
      },
      { headers: this.getAuthHeaders() }
    )
  }

  updateSavedRestaurant(id, status) {
    return axios.patch(
      `${API_URL}/api/saved-restaurants/${id}/`,
      { status },
      { headers: this.getAuthHeaders() }
    )
  }
  updateSavedRestaurantNote(id, privateNote) {
    return axios.patch(
      `${API_URL}/api/saved-restaurants/${id}/`,
      { private_note: privateNote },
      { headers: this.getAuthHeaders() }
    )
}
  deleteSavedRestaurant(id) {
    return axios.delete(`${API_URL}/api/saved-restaurants/${id}/`, {
      headers: this.getAuthHeaders(),
    })
  }

  // Authentication
  authenticateLogin(credentials) {
    return axios.post(`${API_URL}/api/token/`, credentials)
  }

  registerUser(credentials) {
    return axios.post(`${API_URL}/api/register/`, credentials)
  }

  refreshToken(refresh) {
    return axios.post(`${API_URL}/api/token/refresh/`, {
      refresh,
    })
  }
  getAdminUsers() {
    return axios.get(`${API_URL}/api/admin/users/`, {
      headers: this.getAuthHeaders(),
    })
  }

  updateAdminUserStatus(userId, isActive) {
    return axios.patch(
      `${API_URL}/api/admin/users/${userId}/status/`,
      { is_active: isActive },
      { headers: this.getAuthHeaders() },
    )
  }

  getCurrentUser() {
    return axios.get(`${API_URL}/api/me/`, {
      headers: this.getAuthHeaders(),
    })
  }
}

export default new APIService()
