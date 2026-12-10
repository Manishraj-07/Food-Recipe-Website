const express = require('express');
const axios = require('axios');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'food-recipe-api' });
});

app.get('/api/search', async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      return res.status(400).json({ message: 'A search query is required' });
    }

    const response = await axios.get('https://www.themealdb.com/api/json/v1/1/search.php', {
      params: { s: query }
    });
    
    if (response.data.meals) {
      const formattedRecipes = response.data.meals.map(meal => ({
        id: meal.idMeal,
        name: meal.strMeal,
        category: meal.strCategory,
        area: meal.strArea,
        instructions: formatInstructions(meal.strInstructions),
        image: meal.strMealThumb,
        youtube: meal.strYoutube,
        ingredients: getIngredients(meal)
      }));
      res.json(formattedRecipes);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('Error fetching recipes:', error);
    res.status(500).json({ message: 'Failed to fetch recipes' });
  }
});

function formatInstructions(instructions) {
  if (!instructions) {
    return [];
  }

  const normalized = instructions.replace(/\r\n/g, '\n').trim();
  const lineSteps = normalized
    .split(/\n+/)
    .map((step) => step.replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean);

  if (lineSteps.length > 1) {
    return lineSteps;
  }

  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((step) => step.replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean);
}

function getIngredients(meal) {
  const ingredients = [];
  
  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    
    if (ingredient && ingredient.trim() !== '') {
      ingredients.push({
        ingredient,
        measure: measure || ''
      });
    }
  }
  
  return ingredients;
}

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});