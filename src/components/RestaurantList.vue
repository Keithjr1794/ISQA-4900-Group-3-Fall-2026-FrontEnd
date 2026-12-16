<script setup>
import axios from 'axios'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import APIService from '../api/APIService.js'
import { useAuthStore } from '../store/AuthStore.js'

const authStore = useAuthStore()
const route = useRoute()

const restaurants = ref([])
const categories = ref([])
const selectedCategory = ref('')
const search = ref('')
const sortOrder = ref('name,id')
const loading = ref(false)
const error = ref('')
const categoryError = ref('')

const selectedRestaurant = ref(null)
const reviews = ref([])
const reviewsLoading = ref(false)
const reviewsError = ref('')

const showReviewForm = ref(false)
const editingReviewId = ref(null)
const reviewRating = ref(5)
const hoveredRating = ref(0)
const reviewComment = ref('')
const reviewSubmitting = ref(false)
const reviewFormError = ref('')
const reviewSuccess = ref('')

const savingPlace = ref(false)
const saveError = ref('')
const saveSuccess = ref('')

const showRestaurantForm = ref(false)
const restaurantForm = ref(emptyRestaurant())
const restaurantSubmitting = ref(false)
const restaurantFormError = ref('')
const deletingRestaurant = ref(false)
const deleteFailure = ref(null)

let restaurantRequest = 0
let reviewRequest = 0

const averageRating = computed(() => {
  if (!reviews.value.length) return null

  const total = reviews.value.reduce(
    (sum, review) => sum + Number(review.rating),
    0
  )

  return (total / reviews.value.length).toFixed(1)
})

const alreadyReviewed = computed(() =>
  reviews.value.some(
    review => review.user === authStore.user?.id
  )
)

const canDeleteRestaurant = computed(() => {
  const user = authStore.user
  const restaurant = selectedRestaurant.value

  return Boolean(
    user &&
    restaurant &&
    (
      user.is_superuser ||
      restaurant.created_by === user.id
    )
  )
})

async function collectResults(response) {
  if (Array.isArray(response.data)) {
    return response.data
  }

  const results = [...(response.data.results ?? [])]
  let next = response.data.next

  while (next) {
    const page = await axios.get(next, {
      headers: APIService.getAuthHeaders(),
    })

    results.push(...(page.data.results ?? []))
    next = page.data.next
  }

  return results
}

function getErrorMessage(err, fallback) {
  if (err.response?.status === 401) {
    return 'Your session has expired. Please log in again.'
  }

  const data = err.response?.data

  if (data && typeof data === 'object') {
    return Object.values(data)
      .flat()
      .map(String)
      .join(' ')
  }

  return fallback
}

function formatRating(value) {
  const rating = Number(value)

  return Number.isFinite(rating)
    ? rating.toFixed(1)
    : '0.0'
}

async function loadRestaurants() {
  const id = ++restaurantRequest

  loading.value = true
  error.value = ''

  const params = {
    ordering: sortOrder.value,
  }

  if (selectedCategory.value) {
    params.category = selectedCategory.value
  }

  if (search.value.trim()) {
    params.search = search.value.trim()
  }

  try {
    const response = await APIService.getRestaurants(params)
    const results = await collectResults(response)

    if (id === restaurantRequest) {
      restaurants.value = results
    }
  } catch (err) {
    if (id === restaurantRequest) {
      error.value = getErrorMessage(
        err,
        'Unable to load restaurants.'
      )
    }
  } finally {
    if (id === restaurantRequest) {
      loading.value = false
    }
  }
}

async function loadCategories() {
  categoryError.value = ''

  try {
    const response = await APIService.getCategories()
    categories.value = await collectResults(response)
  } catch {
    categoryError.value = 'Unable to load categories.'
  }
}

function selectCategory(id) {
  selectedCategory.value = id
  loadRestaurants()
}

function clearFilters() {
  search.value = ''
  selectedCategory.value = ''
  sortOrder.value = 'name,id'
  loadRestaurants()
}

function resetActions() {
  showReviewForm.value = false
  editingReviewId.value = null
  reviewRating.value = 5
  hoveredRating.value = 0
  reviewComment.value = ''
  reviewFormError.value = ''
  reviewSuccess.value = ''
  saveError.value = ''
  saveSuccess.value = ''
  deleteFailure.value = null
}

function editReview(review) {
  if (review.user !== authStore.user?.id) return

  editingReviewId.value = review.id
  reviewRating.value = Number(review.rating)
  reviewComment.value = review.comment
  reviewFormError.value = ''
  reviewSuccess.value = ''
  showReviewForm.value = true
}

function cancelReview() {
  showReviewForm.value = false
  editingReviewId.value = null
  reviewRating.value = 5
  reviewComment.value = ''
  reviewFormError.value = ''
}

function openRestaurant(restaurant) {
  resetActions()
  selectedRestaurant.value = restaurant
  loadReviews(restaurant.id)
}

async function loadReviews(restaurantId) {
  const id = ++reviewRequest

  reviews.value = []
  reviewsLoading.value = true
  reviewsError.value = ''

  try {
    const response = await APIService.getReviews(restaurantId)
    const results = await collectResults(response)

    if (id === reviewRequest) {
      reviews.value = results.sort(
        (a, b) =>
          new Date(b.created_at) - new Date(a.created_at)
      )
    }
  } catch (err) {
    if (id === reviewRequest) {
      reviewsError.value = getErrorMessage(
        err,
        'Unable to load reviews.'
      )
    }
  } finally {
    if (id === reviewRequest) {
      reviewsLoading.value = false
    }
  }
}

function backToList() {
  reviewRequest++
  selectedRestaurant.value = null
  reviews.value = []
  reviewsError.value = ''
  reviewsLoading.value = false
  resetActions()
}

function formatDate(value) {
  return new Date(value).toLocaleDateString()
}

async function submitReview() {
  if (reviewSubmitting.value || !selectedRestaurant.value) {
    return
  }

  const restaurantId = selectedRestaurant.value.id
  const comment = reviewComment.value.trim()

  reviewFormError.value = ''
  reviewSuccess.value = ''

  if (!comment) {
    reviewFormError.value = 'Please enter your review.'
    return
  }

  reviewSubmitting.value = true

  try {
    if (editingReviewId.value !== null) {
      await APIService.updateReview(editingReviewId.value, {
        rating: Number(reviewRating.value),
        comment,
      })
    } else {
      await APIService.addReview({
        restaurant: restaurantId,
        rating: Number(reviewRating.value),
        comment,
      })
    }

    if (selectedRestaurant.value?.id === restaurantId) {
      const wasEditing = editingReviewId.value !== null
      showReviewForm.value = false
      editingReviewId.value = null
      reviewComment.value = ''
      reviewSuccess.value = wasEditing
        ? 'Your review was updated!'
        : 'Your review was posted!'

      await loadReviews(restaurantId)
    }

    // Refresh card ratings and the current sorting order.
    await loadRestaurants()
  } catch (err) {
    reviewFormError.value = getErrorMessage(
      err,
      'Unable to post your review.'
    )
  } finally {
    reviewSubmitting.value = false
  }
}

async function saveToPlaces() {
  if (savingPlace.value || !selectedRestaurant.value) {
    return
  }

  const restaurantId = selectedRestaurant.value.id

  savingPlace.value = true
  saveError.value = ''
  saveSuccess.value = ''

  try {
    await APIService.saveRestaurant(
      restaurantId,
      'want_to_visit'
    )

    if (selectedRestaurant.value?.id === restaurantId) {
      saveSuccess.value = 'Saved to My Places!'
    }
  } catch (err) {
    if (selectedRestaurant.value?.id === restaurantId) {
      saveError.value = getErrorMessage(
        err,
        'Unable to save this restaurant.'
      )
    }
  } finally {
    savingPlace.value = false
  }
}

function emptyRestaurant() {
  return {
    name: '',
    address: '',
    city: '',
    state: '',
    zip_code: '',
    category: '',
    description: '',
    phone_number: '',
  }
}

async function submitRestaurant() {
  if (!authStore.user || restaurantSubmitting.value) {
    return
  }

  restaurantSubmitting.value = true
  restaurantFormError.value = ''

  try {
    await APIService.addRestaurant({
      ...restaurantForm.value,
    })

    restaurantForm.value = emptyRestaurant()
    showRestaurantForm.value = false
    clearFilters()
  } catch (err) {
    restaurantFormError.value = getErrorMessage(
      err,
      'Unable to add the restaurant.'
    )
  } finally {
    restaurantSubmitting.value = false
  }
}

async function deleteSelectedRestaurant() {
  if (!canDeleteRestaurant.value || deletingRestaurant.value) {
    return
  }

  const restaurant = selectedRestaurant.value

  if (!window.confirm(`Delete ${restaurant.name}?`)) {
    return
  }

  deleteFailure.value = null
  deletingRestaurant.value = true

  try {
    await APIService.deleteRestaurant(restaurant.id)

    if (selectedRestaurant.value?.id === restaurant.id) {
      backToList()
    }

    await loadRestaurants()
  } catch (err) {
    deleteFailure.value = {
      id: restaurant.id,
      message: getErrorMessage(
        err,
        'Unable to delete the restaurant.'
      ),
    }
  } finally {
    deletingRestaurant.value = false
  }
}

onMounted(async () => {
  loadCategories()
  await loadRestaurants()

  if (route.params.id) {
    try {
      const response = await APIService.getRestaurant(
        route.params.id
      )

      openRestaurant(response.data)
    } catch (err) {
      error.value = getErrorMessage(
        err,
        'Unable to load restaurant details.'
      )
    }
  }
})
</script>

<template>
  <section class="restaurant-page">
    <template v-if="!selectedRestaurant">
      <div class="section-heading">
        <span class="eyebrow">EXPLORE & DISCOVER</span>
        <h2>Find your perfect spot</h2>
        <p>Great restaurants are waiting to be discovered.</p>
      </div>

      <!-- ADD RESTAURANT -->
      <div v-if="authStore.user" class="restaurant-create">
        <button
          type="button"
          :disabled="restaurantSubmitting"
          @click="showRestaurantForm = !showRestaurantForm"
        >
          {{ showRestaurantForm ? 'Close Form' : 'Add Restaurant' }}
        </button>

        <form
          v-if="showRestaurantForm"
          @submit.prevent="submitRestaurant"
        >
          <fieldset :disabled="restaurantSubmitting">
            <label>
              Name
              <input
                v-model.trim="restaurantForm.name"
                maxlength="200"
                required
              />
            </label>

            <label>
              Address
              <input
                v-model.trim="restaurantForm.address"
                maxlength="255"
                required
              />
            </label>

            <label>
              City
              <input
                v-model.trim="restaurantForm.city"
                maxlength="100"
                required
              />
            </label>

            <label>
              State
              <input
                v-model.trim="restaurantForm.state"
                maxlength="50"
                required
              />
            </label>

            <label>
              ZIP Code
              <input
                v-model.trim="restaurantForm.zip_code"
                maxlength="10"
              />
            </label>

            <label>
              Category
              <select
                v-model="restaurantForm.category"
                required
              >
                <option disabled value="">
                  Select a category
                </option>

                <option
                  v-for="category in categories"
                  :key="category.id"
                  :value="category.id"
                >
                  {{ category.name }}
                </option>
              </select>
            </label>

            <label>
              Description
              <textarea
                v-model.trim="restaurantForm.description"
                rows="4"
              ></textarea>
            </label>

            <label>
              Phone
              <input
                v-model.trim="restaurantForm.phone_number"
                type="tel"
                maxlength="30"
              />
            </label>

            <p v-if="restaurantFormError" role="alert">
              {{ restaurantFormError }}
            </p>

            <button
              type="submit"
              :disabled="
                restaurantSubmitting ||
                !categories.length
              "
            >
              {{
                restaurantSubmitting
                  ? 'Saving...'
                  : 'Save Restaurant'
              }}
            </button>
          </fieldset>
        </form>
      </div>

      <!-- SEARCH AND SORT -->
      <form
        class="search-bar"
        @submit.prevent="loadRestaurants"
      >
        <label class="search-field">
          <span>Search Restaurants</span>

          <input
            v-model="search"
            type="search"
            placeholder="Search by name, city, or description..."
          />
        </label>

        <label class="sort-field">
          <span>Sort By</span>

          <select
            v-model="sortOrder"
            @change="loadRestaurants"
          >
            <option value="name,id">
              Name: A–Z
            </option>

            <option value="-average_rating,-review_count,name,id">
              Top Rating
            </option>
          </select>
        </label>

        <button type="submit">
          Search
        </button>

        <button
          type="button"
          class="secondary-button"
          @click="clearFilters"
        >
          Clear
        </button>
      </form>

      <!-- CATEGORY FILTERS -->
      <div
        class="category-filters"
        role="group"
        aria-label="Filter by category"
      >
        <button
          type="button"
          class="category-button"
          :class="{ active: selectedCategory === '' }"
          :aria-pressed="selectedCategory === ''"
          @click="selectCategory('')"
        >
          All Restaurants
        </button>

        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          class="category-button"
          :class="{
            active: selectedCategory === category.id,
          }"
          :aria-pressed="selectedCategory === category.id"
          @click="selectCategory(category.id)"
        >
          {{ category.name }}
        </button>
      </div>

      <p v-if="categoryError" role="alert">
        {{ categoryError }}
      </p>

      <div
        v-if="loading"
        class="empty-state"
        role="status"
      >
        <h3>Finding delicious places...</h3>
        <p>Loading restaurants, please wait.</p>
      </div>

      <div
        v-else-if="error"
        class="empty-state"
        role="alert"
      >
        <h3>Something went wrong</h3>
        <p>{{ error }}</p>

        <button type="button" @click="loadRestaurants">
          Try Again
        </button>
      </div>

      <template v-else>
        <p class="result-count" role="status">
          {{ restaurants.length }}
          {{
            restaurants.length === 1
              ? 'restaurant'
              : 'restaurants'
          }}
          found
        </p>

        <div
          v-if="restaurants.length === 0"
          class="empty-state"
        >
          <h3>No restaurants found yet</h3>

          <p>
            Try a different search or clear your filters.
          </p>

          <button type="button" @click="clearFilters">
            Show All Restaurants
          </button>
        </div>

        <!-- RESTAURANT CARDS -->
        <div v-else class="restaurant-list">
          <button
            v-for="restaurant in restaurants"
            :key="restaurant.id"
            type="button"
            class="restaurant-card"
            @click="openRestaurant(restaurant)"
          >
            <span class="card-top">
              <span class="details-link">
                Explore →
              </span>
            </span>

            <span class="restaurant-name">
              {{ restaurant.name }}
            </span>

            <span class="card-rating">
              <template v-if="restaurant.review_count > 0">
                ★ {{ formatRating(restaurant.average_rating) }} / 5
                · {{ restaurant.review_count }}
                {{
                  restaurant.review_count === 1
                    ? 'review'
                    : 'reviews'
                }}
              </template>

              <template v-else>
                No ratings yet
              </template>
            </span>

            <span class="restaurant-meta">
              {{ restaurant.city }}, {{ restaurant.state }}
            </span>

            <span class="category-label">
              {{ restaurant.category_name || 'Restaurant' }}
            </span>

            <span
              v-if="restaurant.description"
              class="card-description"
            >
              {{ restaurant.description }}
            </span>
          </button>
        </div>
      </template>
    </template>

    <!-- RESTAURANT DETAILS -->
    <template v-else>
      <button
        type="button"
        class="back-button"
        @click="backToList"
      >
        ← Back to Restaurants
      </button>

      <article class="details-card">
        <span class="category-label">
          {{ selectedRestaurant.category_name }}
        </span>

        <h1>{{ selectedRestaurant.name }}</h1>

        <p class="address">
          {{ selectedRestaurant.address }},
          {{ selectedRestaurant.city }},
          {{ selectedRestaurant.state }}
          {{ selectedRestaurant.zip_code }}
        </p>

        <p v-if="selectedRestaurant.phone_number" class="muted">
          Phone: {{ selectedRestaurant.phone_number }}
        </p>

        <button
          v-if="canDeleteRestaurant"
          type="button"
          :disabled="deletingRestaurant"
          @click="deleteSelectedRestaurant"
        >
          {{
            deletingRestaurant
              ? 'Deleting...'
              : 'Delete Restaurant'
          }}
        </button>

        <p
          v-if="deleteFailure?.id === selectedRestaurant.id"
          role="alert"
        >
          {{ deleteFailure.message }}
        </p>

        <p
          v-if="!reviewsLoading && !reviewsError"
          class="rating-summary"
        >
          <template v-if="averageRating">
            ★ {{ averageRating }} / 5
            · {{ reviews.length }}
            {{ reviews.length === 1 ? 'review' : 'reviews' }}
          </template>

          <template v-else>
            No ratings yet
          </template>
        </p>

        <p class="description">
          {{
            selectedRestaurant.description ||
            'No description available.'
          }}
        </p>

        <div class="detail-actions">
          <button
            v-if="!alreadyReviewed"
            type="button"
            :disabled="
              reviewSubmitting ||
              reviewsLoading
            "
            @click="showReviewForm ? cancelReview() : showReviewForm = true"
          >
            {{
              showReviewForm
                ? 'Cancel Review'
                : 'Write a Review'
            }}
          </button>

          <button
            type="button"
            class="secondary-button"
            :disabled="
              savingPlace ||
              Boolean(saveSuccess)
            "
            @click="saveToPlaces"
          >
            {{
              savingPlace
                ? 'Saving...'
                : (saveSuccess ? '♥ Saved' : '♡ Save to My Places')
            }}
          </button>
        </div>

        <p v-if="alreadyReviewed" class="muted">
          You have already reviewed this restaurant. You can edit your review below.
        </p>

        <p
          v-if="saveSuccess"
          class="success-message"
          role="status"
        >
          {{ saveSuccess }}

          <router-link to="/my-places">
            View My Places
          </router-link>
        </p>

        <p v-if="saveError" role="alert">
          {{ saveError }}
        </p>

        <p
          v-if="reviewSuccess"
          class="success-message"
          role="status"
        >
          {{ reviewSuccess }}
        </p>

        <!-- REVIEW FORM -->
        <form
          v-if="showReviewForm && (!alreadyReviewed || editingReviewId !== null)"
          class="review-form"
          @submit.prevent="submitReview"
        >
          <h2>{{ editingReviewId !== null ? 'Edit Your Review' : 'Share Your Experience' }}</h2>

          <p>
            Posting as {{ authStore.user?.username }}
          </p>

          <p class="review-label">
            How would you rate this restaurant?
          </p>

          <div
            class="star-picker"
            role="group"
            aria-label="Rating"
          >
            <button
              v-for="star in 5"
              :key="star"
              type="button"
              class="star-button"
              :class="{
                lit: star <= (hoveredRating || reviewRating),
              }"
              :aria-label="`${star} stars`"
              :aria-pressed="reviewRating === star"
              :disabled="reviewSubmitting"
              @mouseenter="hoveredRating = star"
              @mouseleave="hoveredRating = 0"
              @focus="hoveredRating = star"
              @blur="hoveredRating = 0"
              @click="reviewRating = star"
            >
              ★
            </button>

            <span class="rating-label">
              {{ reviewRating }} / 5
            </span>
          </div>

          <label for="review-comment">
            Your Review
          </label>

          <textarea
            id="review-comment"
            v-model="reviewComment"
            rows="4"
            placeholder="Tell us about your experience..."
            :disabled="reviewSubmitting"
            required
          ></textarea>

          <p v-if="reviewFormError" role="alert">
            {{ reviewFormError }}
          </p>

          <button
            type="submit"
            :disabled="reviewSubmitting"
          >
            {{
              reviewSubmitting
                ? 'Saving...'
                : (editingReviewId !== null ? 'Save Changes' : 'Submit Review')
            }}
          </button>
          <button type="button" class="secondary-button" :disabled="reviewSubmitting" @click="cancelReview">
            Cancel
          </button>
        </form>
      </article>

      <!-- COMMUNITY REVIEWS -->
      <section class="reviews-section">
        <h2>Community Reviews</h2>

        <p v-if="reviewsLoading" role="status">
          Loading reviews...
        </p>

        <div v-else-if="reviewsError" role="alert">
          <p>{{ reviewsError }}</p>

          <button
            type="button"
            @click="loadReviews(selectedRestaurant.id)"
          >
            Try Again
          </button>
        </div>

        <p
          v-else-if="reviews.length === 0"
          class="muted"
        >
          No reviews yet. Be the first to share your experience!
        </p>

        <div v-else class="reviews-list">
          <article
            v-for="review in reviews"
            :key="review.id"
            class="review-card"
          >
            <div class="review-heading">
              <strong>
                {{ review.username || 'User' }}
              </strong>

              <time :datetime="review.created_at">
                {{ formatDate(review.created_at) }}
              </time>
            </div>

            <p class="review-rating">
              ★ {{ review.rating }} / 5
            </p>

            <p class="review-comment">
              {{ review.comment }}
            </p>
            <button
              v-if="authStore.user && review.user === authStore.user.id"
              type="button"
              class="secondary-button"
              :disabled="reviewSubmitting"
              @click="editReview(review)"
            >
              Edit Your Review
            </button>
          </article>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.restaurant-page {
  width: 100%;
  max-width: 1180px;
  margin: auto;
  padding: 28px 24px 70px;
  color: #392723;
}

h1,
h2,
h3 {
  color: #71372e;
}

p {
  line-height: 1.7;
}

button,
input,
textarea,
select {
  font: inherit;
}

button {
  padding: 12px 20px;
  background: #71372e;
  color: #fff7ef;
  border: 1px solid #71372e;
  border-radius: 9px;
  cursor: pointer;
  transition: 0.2s ease;
}

button:hover:not(:disabled) {
  background: #8d4a4c;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

button:focus-visible,
input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  outline: 3px solid #d59a37;
  outline-offset: 3px;
}

input,
textarea,
select {
  width: 100%;
  min-width: 0;
  padding: 13px;
  background: white;
  color: #512b25;
  border: 1px solid #bda99b;
  border-radius: 8px;
}

textarea {
  resize: vertical;
}

.eyebrow {
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: 800;
  color: #b58463;
}

.section-heading {
  margin: 20px 0 22px;
}

.section-heading h2 {
  font-size: 30px;
  margin: 8px 0;
}

.section-heading p {
  color: #735c50;
}

/* Add Restaurant */
.restaurant-create {
  margin-bottom: 20px;
}

.restaurant-create form {
  max-width: 520px;
  margin-top: 15px;
}

.restaurant-create fieldset {
  display: grid;
  gap: 14px;
  min-width: 0;
  margin: 0;
  padding: 22px;
  background: #fffaf6;
  border: 1px solid #eaded3;
  border-radius: 16px;
}

.restaurant-create label {
  display: grid;
  gap: 7px;
  font-weight: bold;
}

/* Search and Sort */
.search-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px;
  padding: 22px;
  background: #fffaf6;
  border: 1px solid #eaded3;
  border-radius: 16px;
}

.search-field {
  display: grid;
  flex: 1;
  gap: 8px;
  min-width: 0;
  flex-basis: 220px;
  font-weight: bold;
}

.sort-field {
  display: grid;
  gap: 8px;
  font-weight: bold;
}

.secondary-button {
  background: transparent;
  color: #71372e;
}

.secondary-button:hover:not(:disabled) {
  color: white;
}

/* Categories */
.category-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 24px 0;
}

.category-button {
  background: white;
  color: #71372e;
  border: 1px solid #d9c3b2;
  border-radius: 30px;
  padding: 9px 18px;
}

.category-button.active {
  background: #71372e;
  color: white;
}

.category-button:hover:not(:disabled) {
  color: white;
}

.result-count,
.muted {
  color: #735c50;
}

/* Restaurant Cards */
.restaurant-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.restaurant-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 13px;
  width: 100%;
  min-width: 0;
  min-height: 190px;
  padding: 25px;
  background: white;
  color: #392723;
  border: 1px solid #e1cfc3;
  border-radius: 17px;
  text-align: left;
  overflow-wrap: anywhere;
  box-shadow: 0 8px 22px #52242e0d;
}

.restaurant-card:hover:not(:disabled) {
  transform: translateY(-4px);
  background: #fffaf6;
  box-shadow: 0 18px 35px #52242e20;
}

.card-top {
  display: flex;
  width: 100%;
  justify-content: space-between;
  align-items: center;
}

.details-link {
  color: #71372e;
  font-size: 13px;
  font-weight: bold;
}

.restaurant-name {
  font-size: 23px;
  font-weight: bold;
  color: #71372e;
}

.card-rating {
  color: #956a32;
  font-size: 14px;
  font-weight: bold;
}

.restaurant-meta {
  color: #735c50;
  font-size: 14px;
}

.category-label {
  display: inline-block;
  padding: 7px 14px;
  background: #eee1d4;
  color: #633d32;
  border-radius: 30px;
  font-size: 13px;
}

.card-description {
  color: #735c50;
  line-height: 1.6;
}

/* Empty States */
.empty-state {
  padding: 55px 24px;
  background: #fffaf6;
  border: 1px dashed #d9c3b2;
  border-radius: 18px;
  text-align: center;
}

.empty-state h3 {
  font-size: 24px;
}

.empty-state p {
  max-width: 480px;
  margin: 0 auto 22px;
  color: #735c50;
}

/* Restaurant Details */
.back-button {
  margin-bottom: 24px;
  background: transparent;
  color: #71372e;
  border: none;
}

.back-button:hover:not(:disabled) {
  color: #71372e;
  background: #f4e5d9;
}

.details-card,
.review-card {
  padding: 30px;
  background: white;
  border: 1px solid #e1cfc3;
  border-radius: 18px;
  box-shadow: 0 10px 25px #52242e0d;
}

.details-card h1 {
  margin: 18px 0;
  font-size: 38px;
  overflow-wrap: anywhere;
}

.address,
.description {
  color: #735c50;
}

.description,
.review-comment {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.rating-summary,
.review-rating {
  color: #956a32;
  font-weight: bold;
}

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 25px;
}

/* Review Form */
.review-form {
  display: grid;
  gap: 14px;
  margin-top: 30px;
  padding-top: 25px;
  border-top: 1px solid #e1cfc3;
}

.review-form label,
.review-label {
  font-weight: bold;
}

.review-label {
  margin-bottom: 0;
}

.star-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.star-button {
  padding: 3px 6px;
  background: transparent;
  color: #cbbeb4;
  border: none;
  font-size: 35px;
}

.star-button.lit {
  color: #d59a37;
}

.star-button:hover:not(:disabled) {
  background: transparent;
  color: #d59a37;
  transform: scale(1.12);
}

.rating-label {
  margin-left: 12px;
  color: #735c50;
  font-weight: bold;
}

.success-message {
  color: #28572b;
}

.success-message a {
  color: #71372e;
  font-weight: bold;
}

/* Community Reviews */
.reviews-section {
  margin-top: 35px;
}

.reviews-list {
  display: grid;
  gap: 16px;
}

.review-heading {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 15px;
}

.review-heading time {
  color: #735c50;
  font-size: 13px;
}

[role="alert"] {
  color: #8c2222;
}

/* Mobile */
@media (max-width: 760px) {
  .restaurant-list {
    grid-template-columns: 1fr;
  }

  .restaurant-page {
    padding: 20px 15px 50px;
  }

  .search-bar {
    padding: 16px;
  }

  .search-field,
  .sort-field {
    width: 100%;
    flex-basis: 100%;
  }

  .details-card,
  .review-card {
    padding: 20px;
  }

  .section-heading h2 {
    font-size: 25px;
  }

  .details-card h1 {
    font-size: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }

  .restaurant-card:hover:not(:disabled),
  .star-button:hover:not(:disabled) {
    transform: none;
  }
}
</style>
