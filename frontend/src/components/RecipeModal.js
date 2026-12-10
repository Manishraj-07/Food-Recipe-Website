import React, { useEffect } from 'react';
import './RecipeModal.css';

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

  const embedUrl = getYouTubeEmbedUrl(recipe.youtube) || getYouTubeSearchEmbedUrl(recipe.name);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{recipe.name}</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {embedUrl ? (
            <div className="recipe-video-container">
              <iframe
                src={embedUrl}
                title={`${recipe.name} video tutorial`}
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
                <span className="recipe-category">{recipe.category}</span>
                <span className="recipe-area">{recipe.area}</span>
              </div>
            </div>

            <div className="ingredients-section">
              <h3>Ingredients</h3>
              <ul className="ingredients-list">
                {recipe.ingredients.map((item, index) => (
                  <li key={index}>
                    <span className="ingredient-measure">{item.measure}</span>
                    <span className="ingredient-name">{item.ingredient}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="instructions-section">
              <h3>Instructions</h3>
              {Array.isArray(recipe.instructions) && recipe.instructions.length > 0 ? (
                <ol className="instructions-list">
                  {recipe.instructions.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p>{typeof recipe.instructions === 'string' ? recipe.instructions : 'Instructions are not available.'}</p>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeModal;