import React, { useEffect, useState } from 'react';
import './RecipeModal.css';

const FIELD_SEPARATOR = '\n§FIELD§\n';
const translationCache = new Map();

const splitTextByBytes = (text, maxBytes = 430) => {
  const words = text.split(/\s+/).filter(Boolean);
  const parts = [];
  let currentPart = '';

  for (const word of words) {
    const candidate = currentPart ? `${currentPart} ${word}` : word;
    if (new TextEncoder().encode(candidate).length > maxBytes && currentPart) {
      parts.push(currentPart);
      currentPart = word;
    } else {
      currentPart = candidate;
    }
  }

  if (currentPart) parts.push(currentPart);
  return parts.length ? parts : [''];
};

const translateTextsToHindi = async (texts) => {
  const segments = texts.flatMap((text, index) => {
    const value = String(text || '').trim();
    return value ? splitTextByBytes(value, 430).map((part) => ({ index, part })) : [];
  });
  const translatedParts = new Array(segments.length);
  const batches = [];
  let batch = [];

  for (const segment of segments) {
    const candidate = [...batch, segment];
    const candidateText = candidate.map((item) => item.part).join(FIELD_SEPARATOR);
    if (new TextEncoder().encode(candidateText).length > 480 && batch.length) {
      batches.push(batch);
      batch = [segment];
    } else {
      batch = candidate;
    }
  }
  if (batch.length) batches.push(batch);

  for (const batchItems of batches) {
    const query = new URLSearchParams({
      q: batchItems.map((item) => item.part).join(FIELD_SEPARATOR),
      langpair: 'en|hi'
    });
    const response = await fetch(`https://api.mymemory.translated.net/get?${query}`);
    if (!response.ok) {
      throw new Error('Hindi translation service is unavailable.');
    }

    const result = await response.json();
    if (result.responseStatus !== 200 || !result.responseData?.translatedText) {
      throw new Error(result.responseDetails || 'Hindi translation could not be completed.');
    }

    const translatedBatch = result.responseData.translatedText.split(FIELD_SEPARATOR);
    if (translatedBatch.length !== batchItems.length) {
      throw new Error('Hindi translation returned an incomplete result.');
    }
    batchItems.forEach((item, index) => {
      translatedParts[segments.indexOf(item)] = translatedBatch[index].trim();
    });
  }

  return texts.map((_, index) =>
    segments
      .map((segment, partIndex) => segment.index === index ? translatedParts[partIndex] : null)
      .filter(Boolean)
      .join(' ')
  );
};

const translateRecipeToHindi = async (recipe) => {
  const instructionSteps = Array.isArray(recipe.instructions)
    ? recipe.instructions
    : [recipe.instructions || ''];
  const values = [
    recipe.name,
    recipe.category,
    recipe.area,
    ...recipe.ingredients.flatMap((item) => [item.measure, item.ingredient]),
    ...instructionSteps
  ];
  const translated = await translateTextsToHindi(values);
  let cursor = 3;
  const ingredients = recipe.ingredients.map(() => {
    const measure = translated[cursor];
    const ingredient = translated[cursor + 1];
    cursor += 2;
    return { measure, ingredient };
  });
  const instructions = translated.slice(cursor);

  return {
    ...recipe,
    name: translated[0],
    category: translated[1],
    area: translated[2],
    ingredients,
    instructions: Array.isArray(recipe.instructions) ? instructions : instructions[0]
  };
};

const getYouTubeEmbedUrl = (url) => {
  if (!url) return null;

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.hostname.includes('youtu.be')) {
      return `https://www.youtube.com/embed/${parsedUrl.pathname.slice(1)}`;
    }

    const videoId = parsedUrl.searchParams.get('v');
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  } catch (error) {
    return null;
  }
};

const getYouTubeSearchEmbedUrl = (recipeName) => {
  if (!recipeName) return null;
  const query = encodeURIComponent(`${recipeName} recipe`);
  return `https://www.youtube.com/embed?listType=search&list=${query}`;
};

const RecipeModal = ({ recipe, onClose }) => {
  const [language, setLanguage] = useState('en');
  const [translatedRecipe, setTranslatedRecipe] = useState(null);
  const [translationLoading, setTranslationLoading] = useState(false);
  const [translationError, setTranslationError] = useState('');

  useEffect(() => {
    const { body, documentElement } = document;
    const previousBodyOverflow = body.style.overflow;
    const previousDocumentOverflow = documentElement.style.overflow;

    body.style.overflow = 'hidden';
    documentElement.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previousBodyOverflow;
      documentElement.style.overflow = previousDocumentOverflow;
    };
  }, []);

  const handleLanguageChange = async (event) => {
    const nextLanguage = event.target.value;
    setLanguage(nextLanguage);
    setTranslationError('');

    if (nextLanguage === 'en') {
      setTranslationLoading(false);
      return;
    }

    const cacheKey = String(recipe.id);
    if (translationCache.has(cacheKey)) {
      setTranslatedRecipe(translationCache.get(cacheKey));
      return;
    }

    setTranslationLoading(true);
    try {
      const translated = await translateRecipeToHindi(recipe);
      translationCache.set(cacheKey, translated);
      setTranslatedRecipe(translated);
    } catch (error) {
      setTranslationError('Hindi translation could not be loaded. Please try again.');
    } finally {
      setTranslationLoading(false);
    }
  };

  const displayRecipe = language === 'hi' && translatedRecipe ? translatedRecipe : recipe;
  const embedUrl = getYouTubeEmbedUrl(recipe.youtube) || getYouTubeSearchEmbedUrl(recipe.name);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{displayRecipe.name}</h2>
          <div className="modal-header-actions">
            <label className="language-control">
              <span>{language === 'hi' ? 'भाषा' : 'Language'}</span>
              <select value={language} onChange={handleLanguageChange} aria-label="Recipe language">
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <button className="close-button" onClick={onClose} aria-label="Close recipe">×</button>
          </div>
        </div>

        <div className="modal-body">
          {embedUrl ? (
            <div className="recipe-video-container">
              <iframe
                src={embedUrl}
                title={`${displayRecipe.name} video tutorial`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="recipe-image-container">
              <img src={recipe.image} alt={recipe.name} />
            </div>
          )}

          <div className="recipe-details">
            <div className="recipe-overview">
              <div className="recipe-metadata">
                <span className="recipe-category">{displayRecipe.category}</span>
                <span className="recipe-area">{displayRecipe.area}</span>
              </div>
            </div>

            <div className="ingredients-section">
              <h3>{language === 'hi' ? 'सामग्री' : 'Ingredients'}</h3>
              <ul className="ingredients-list">
                {displayRecipe.ingredients.map((item, index) => (
                  <li key={index}>
                    <span className="ingredient-measure">{item.measure}</span>
                    <span className="ingredient-name">{item.ingredient}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="instructions-section">
              <h3>{language === 'hi' ? 'बनाने की विधि' : 'Instructions'}</h3>
              {translationLoading && <p className="translation-status">हिंदी में अनुवाद हो रहा है...</p>}
              {translationError && <p className="translation-error">{translationError}</p>}
              {Array.isArray(displayRecipe.instructions) && displayRecipe.instructions.length > 0 ? (
                <ol className="instructions-list">
                  {displayRecipe.instructions.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p>{typeof displayRecipe.instructions === 'string' ? displayRecipe.instructions : 'Instructions are not available.'}</p>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeModal;