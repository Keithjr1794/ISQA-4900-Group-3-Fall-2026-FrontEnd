
<template>
  <section class="places-page">
    <div class="page-heading">
      <span class="eyebrow">YOUR COLLECTION</span>
      <h1>My Places</h1>
      <p>Keep your favorite restaurants close and plan your next visit.</p>
    </div>

    <p v-if="successMessage" class="success-message" role="status">
      {{ successMessage }}
    </p>

    <p v-if="actionError" class="error-message" role="alert">
      {{ actionError }}
    </p>

    <div v-if="loading" class="message">
      Loading your saved restaurants...
    </div>

    <div v-else-if="error" class="message">
      <h2>Something went wrong</h2>
      <p>{{ error }}</p>
      <button type="button" @click="loadPlaces">Try Again</button>
    </div>

    <div v-else-if="places.length === 0" class="empty-state">
      <h2>No saved restaurants yet</h2>
      <p>Explore restaurants and save the ones you love!</p>

      <router-link to="/restaurants" class="primary-button">
        Explore Restaurants &rarr;
      </router-link>
    </div>

    <template v-else>
      <div class="collection-count">
        {{ places.length }}
        {{ places.length === 1 ? 'saved place' : 'saved places' }}
      </div>

      <div class="places-grid">
        <article
          v-for="place in places"
          :key="place.id"
          class="place-card"
        >
          <div class="card-top">
            <span class="category">
              {{ categoryName(place.restaurant) }}
            </span>
            <span class="heart" aria-label="Saved restaurant">
              &#9829;
            </span>
          </div>

          <h2>{{ restaurantName(place.restaurant) }}</h2>

          <p class="location">
            {{ restaurantLocation(place.restaurant) }}
          </p>

          <p class="description">
            {{ restaurantDescription(place.restaurant) }}
          </p>

          <span class="saved-label">
            &#10003; Saved to My Places
          </span>

          <div class="private-note-section">
            <label :for="`note-${place.id}`">
              My Private Note
            </label>

            <textarea
              :id="`note-${place.id}`"
              v-model="place.private_note"
              placeholder="Write a private note about this restaurant..."
              rows="3"
              :disabled="savingNoteId === place.id"
            ></textarea>

            <button
              type="button"
              class="primary-button"
              :disabled="savingNoteId !== null"
              @click="saveNote(place)"
            >
              {{ savingNoteId === place.id ? 'Saving...' : 'Save Note' }}
            </button>
          </div>

          <div class="card-actions">
            <router-link
              v-if="restaurantId(place.restaurant)"
              :to="`/restaurants/${restaurantId(place.restaurant)}`"
              class="primary-button"
            >
              View Restaurant &rarr;
            </router-link>

            <button
              type="button"
              class="remove-button"
              :disabled="removingId !== null"
              @click="removePlace(place)"
            >
              {{ removingId === place.id ? 'Removing...' : 'Remove' }}
            </button>
          </div>
        </article>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import APIService from '../api/APIService'

const places = ref([])
const loading = ref(true)
const error = ref('')
const actionError = ref('')
const successMessage = ref('')
const removingId = ref(null)
const savingNoteId = ref(null)

function restaurantId(restaurant) {
  return typeof restaurant === 'object' && restaurant !== null
    ? restaurant.id
    : restaurant
}

function restaurantName(restaurant) {
  return typeof restaurant === 'object' && restaurant !== null
    ? restaurant.name || 'Restaurant'
    : 'Saved Restaurant'
}

function restaurantLocation(restaurant) {
  if (typeof restaurant !== 'object' || restaurant === null) {
    return 'Location unavailable'
  }

  return [restaurant.city, restaurant.state]
    .filter(Boolean)
    .join(', ') || restaurant.address || 'Location unavailable'
}

function restaurantDescription(restaurant) {
  if (typeof restaurant !== 'object' || restaurant === null) {
    return 'One of your saved restaurants.'
  }

  return restaurant.description || 'A place worth visiting!'
}

function categoryName(restaurant) {
  if (typeof restaurant !== 'object' || restaurant === null) {
    return 'Restaurant'
  }

  const category = restaurant.category

  if (typeof category === 'object' && category !== null) {
    return category.name || 'Restaurant'
  }

  return restaurant.category_name || 'Restaurant'
}

async function loadPlaces() {
  loading.value = true
  error.value = ''
  actionError.value = ''

  try {
    const response = await APIService.getSavedRestaurants()
    const data = response.data

    const savedPlaces = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
        ? data.results
        : []

    places.value = await Promise.all(
      savedPlaces.map(async (place) => {
        const normalizedPlace = {
          ...place,
          private_note: place.private_note || '',
        }

        const id = restaurantId(place.restaurant)

        if (
          !id ||
          (
            typeof place.restaurant === 'object' &&
            place.restaurant !== null &&
            place.restaurant.name
          )
        ) {
          return normalizedPlace
        }

        try {
          const restaurantResponse = await APIService.getRestaurant(id)

          return {
            ...normalizedPlace,
            restaurant: restaurantResponse.data,
          }
        } catch (err) {
          console.error(`Unable to load restaurant ${id}:`, err)
          return normalizedPlace
        }
      })
    )
  } catch (err) {
    console.error('Unable to load saved restaurants:', err)
    error.value = 'Could not load your saved restaurants.'
  } finally {
    loading.value = false
  }
}

async function saveNote(place) {
  if (savingNoteId.value !== null) return

  savingNoteId.value = place.id
  successMessage.value = ''
  actionError.value = ''

  try {
    const response = await APIService.updateSavedRestaurantNote(
      place.id,
      place.private_note || ''
    )

    place.private_note = response.data.private_note ?? ''
    successMessage.value = 'Private note saved successfully!'
  } catch (err) {
    console.error('Unable to save private note:', err)
    actionError.value = 'Unable to save your private note. Please try again.'
  } finally {
    savingNoteId.value = null
  }
}

async function removePlace(place) {
  if (removingId.value !== null) return

  if (!window.confirm('Remove this restaurant from My Places?')) {
    return
  }

  removingId.value = place.id
  successMessage.value = ''
  actionError.value = ''

  try {
    await APIService.deleteSavedRestaurant(place.id)

    places.value = places.value.filter(
      item => item.id !== place.id
    )

    successMessage.value =
      'Restaurant removed from My Places successfully!'
  } catch (err) {
    console.error('Unable to remove restaurant:', err)
    actionError.value =
      'Could not remove the restaurant. Please try again.'
  } finally {
    removingId.value = null
  }
}

onMounted(loadPlaces)
</script>

<style scoped>
.places-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 50px 24px 90px;
  color: #71372e;
}

.page-heading {
  margin-bottom: 34px;
}

.eyebrow {
  color: #bd855c;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 3px;
}

h1 {
  font-size: clamp(36px, 5vw, 52px);
  margin: 12px 0;
}

.page-heading p {
  color: #84675e;
  font-size: 17px;
}

.success-message {
  padding: 14px 18px;
  margin-bottom: 20px;
  border-radius: 10px;
  background: #e7f5eb;
  color: #24643d;
  font-weight: 700;
}

.error-message {
  padding: 14px 18px;
  margin-bottom: 20px;
  border-radius: 10px;
  background: #fde8e8;
  color: #a12424;
  font-weight: 700;
}

.collection-count {
  margin-bottom: 22px;
  font-weight: 700;
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 24px;
}

.place-card {
  background: #fffaf6;
  border: 1px solid #ead9cf;
  border-radius: 22px;
  padding: 28px;
  box-shadow: 0 12px 30px rgba(80, 35, 35, 0.07);
  transition: transform 0.2s, box-shadow 0.2s;
}

.place-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 35px rgba(80, 35, 35, 0.12);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.category {
  background: #f2e7e5;
  color: #71372e;
  border-radius: 20px;
  padding: 7px 14px;
  font-size: 12px;
  font-weight: 700;
}

.heart {
  font-size: 26px;
  color: #a45a64;
}

.place-card h2 {
  margin: 24px 0 10px;
  font-size: 25px;
}

.location {
  color: #9b6470;
  font-size: 14px;
}

.description {
  color: #765e56;
  line-height: 1.7;
  min-height: 70px;
}

.saved-label {
  display: inline-block;
  color: #4e8062;
  font-size: 13px;
  font-weight: 700;
  margin: 12px 0 20px;
}

.private-note-section {
  margin: 20px 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.private-note-section label {
  font-weight: 700;
  font-size: 14px;
}

.private-note-section textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid #cba99b;
  border-radius: 10px;
  font-family: inherit;
  font-size: 14px;
  resize: vertical;
  box-sizing: border-box;
}

.private-note-section textarea:focus {
  outline: 2px solid #bd855c;
  outline-offset: 2px;
}

.private-note-section button {
  align-self: flex-start;
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.primary-button,
.remove-button,
.message button {
  display: inline-block;
  padding: 12px 17px;
  border-radius: 10px;
  text-decoration: none;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.primary-button,
.message button {
  background: #71372e;
  color: white;
  border: 1px solid #71372e;
}

.primary-button:hover,
.message button:hover {
  background: #5b2b25;
}

.remove-button {
  background: transparent;
  color: #71372e;
  border: 1px solid #cba99b;
}

.remove-button:hover:not(:disabled) {
  background: #f2e7e5;
}

button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.empty-state,
.message {
  text-align: center;
  padding: 75px 24px;
  background: #fffaf6;
  border: 1px dashed #e0c6b8;
  border-radius: 22px;
}

.empty-state h2,
.message h2 {
  margin-bottom: 10px;
}

.empty-state p,
.message p {
  color: #84675e;
  margin-bottom: 25px;
}
</style>
