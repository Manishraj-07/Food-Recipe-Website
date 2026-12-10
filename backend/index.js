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
      const formattedRecipes = await Promise.all(response.data.meals.map(async meal => {
        let instructions = formatInstructions(meal.strInstructions);

        if (instructions.length === 0) {
          try {
            const detailResponse = await axios.get('https://www.themealdb.com/api/json/v1/1/lookup.php', {
              params: { i: meal.idMeal }
            });
            const detailedMeal = detailResponse.data.meals?.[0];
            instructions = formatInstructions(detailedMeal?.strInstructions);
          } catch (detailError) {
            console.error(`Could not load recipe details for ${meal.strMeal}:`, detailError.message);
          }
        }

        const ingredients = getIngredients(meal);

        if (instructions.length === 0) {
          instructions = createIngredientFallback(meal, ingredients);
        }

        return {
          id: meal.idMeal,
          name: meal.strMeal,
          category: meal.strCategory,
          area: meal.strArea,
          instructions,
          image: meal.strMealThumb,
          youtube: normalizeYouTubeUrl(meal.strYoutube),
          ingredients
        };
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
  if (typeof instructions !== 'string' || !instructions.trim()) {
    return [];
  }

  const normalized = instructions.replace(/\r\n/g, '\n').trim();
  const stepHeader = /^\s*(?:step\s*)?\d+(?:[.)]|\s*[:.-])\s*/i;
  const bareStepHeader = /^\s*(?:step\s*)?\d+\s*$/i;
  const lines = normalized.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const numberedSteps = [];
  let currentStep = '';

  for (const line of lines) {
    if (stepHeader.test(line)) {
      if (currentStep) numberedSteps.push(currentStep.trim());
      currentStep = line.replace(stepHeader, '').trim();
    } else if (bareStepHeader.test(line)) {
      if (currentStep) numberedSteps.push(currentStep.trim());
      currentStep = '';
    } else if (currentStep) {
      currentStep += ` ${line}`;
    } else {
      currentStep = currentStep ? `${currentStep} ${line}` : line;
    }
  }

  if (currentStep) numberedSteps.push(currentStep.trim());

  if (numberedSteps.length > 1) {
    return numberedSteps.filter((step) => step && !bareStepHeader.test(step));
  }

  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((step) => step.replace(/^\d+[.)]\s*/, '').replace(/^step\s*\d+\s*/i, '').trim())
    .filter((step) => step && !bareStepHeader.test(step));
}

function createIngredientFallback(meal, ingredients) {
  const ingredientNames = ingredients
    .slice(0, 6)
    .map((item) => item.ingredient)
    .filter(Boolean);

  const preparation = ingredientNames.length > 0
    ? `Prepare and measure ${ingredientNames.join(', ')}.`
    : 'Prepare the listed ingredients and measure them before cooking.';

  return [
    preparation,
    `Combine the ingredients as needed for ${meal.strMeal}, following the seasoning and quantities listed above.`,
    'Cook using a suitable pan or oven until the dish is fully cooked and the ingredients are tender.',
    'Taste, adjust the seasoning, let it rest briefly, and serve.'
  ];
}

function normalizeYouTubeUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : null;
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