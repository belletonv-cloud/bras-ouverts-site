<template>
  <div class="admin-wrapper">

    <!-- NON CONNECTÉ -->
    <div v-if="!user" class="login-screen">
      <div class="login-card">
        <div class="login-logo">🛍️</div>
        <h1>La P'tite Boutik</h1>
        <p>Interface d'administration</p>
        <button class="btn-google" @click="login" :disabled="loading">
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" />
          {{ loading ? 'Connexion...' : 'Se connecter avec Google' }}
        </button>
        <p class="login-error" v-if="error">{{ error }}</p>
      </div>
    </div>

    <!-- CONNECTÉ MAIS PAS ADMIN -->
    <div v-else-if="!isAdmin" class="login-screen">
      <div class="login-card">
        <div class="login-logo">🚫</div>
        <h1>Accès refusé</h1>
        <p>{{ user.email }} n'est pas autorisé à accéder à cette interface.</p>
        <!-- Demande d'accès : e-mail à l'Association (même adresse que le formulaire de contact) -->
        <button v-if="!demande.envoyee" class="btn-demande" @click="demanderAcces" :disabled="demande.enCours">
          ✉️ {{ demande.enCours ? 'Envoi…' : "Demander l'accès" }}
        </button>
        <p v-if="demande.message" class="demande-msg" :class="{ ok: demande.envoyee }" role="status">{{ demande.message }}</p>
        <button class="btn-google" @click="switchAccount" :disabled="loading">
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" />
          🔄 {{ loading ? 'Connexion...' : 'Se connecter avec un autre compte' }}
        </button>
        <button class="btn-denied-logout" @click="logout">🚪 Se déconnecter</button>
        <p class="login-error" v-if="error">{{ error }}</p>
      </div>
    </div>

    <!-- ADMIN CONNECTÉ -->
    <div v-else class="admin-layout">
      <header class="admin-header">
        <h1>🛍️ Admin — La P'tite Boutik</h1>
        <div class="admin-header-right">
          <a :href="SITE_EN_LIGNE + BASE" target="_blank" rel="noopener" class="btn-preview-site">🌐 Voir le site</a>
          <button class="btn-preview-toggle" @click="showPreview = !showPreview" :title="showPreview ? 'Fermer l\'aperçu' : 'Ouvrir l\'aperçu'">
            {{ showPreview ? '✕ Fermer aperçu' : '👁 Aperçu' }}
          </button>
          <div class="admin-user">
            <img :src="user.photoURL" :alt="user.displayName" class="user-avatar" v-if="user.photoURL && !avatarLoadError" referrerpolicy="no-referrer" @error="avatarLoadError = true" />
            <div class="user-avatar user-avatar-initials" v-else aria-hidden="true">{{ (user.displayName || user.email || '?')[0].toUpperCase() }}</div>
            <span>{{ user.displayName }}</span>
            <button class="btn-switch-account" @click="switchAccount" title="Se connecter avec un autre compte Google">↔ Changer</button>
            <button class="btn-logout" @click="logout">Déconnexion</button>
          </div>
        </div>
      </header>

      <!-- Panneau preview iframe -->
      <div class="preview-panel" v-if="showPreview">
        <div class="preview-panel-bar">
          <span>Aperçu du site {{ previewMode === 'local' ? 'local' : 'déployé' }}</span>
          <button @click="togglePreviewMode" class="btn-refresh">{{ previewMode === 'local' ? '🌐 Site déployé' : '💻 Local' }}</button>
          <button @click="refreshPreview" class="btn-refresh">↺ Rafraîchir</button>
          <button @click="showPreview = false" class="btn-close-preview">✕</button>
        </div>
        <iframe :src="previewSrc" class="preview-iframe" title="Aperçu du site"></iframe>
      </div>

      <nav class="admin-nav">
        <button :class="{ active: tab === 'fermetures' }" @click="tab = 'fermetures'">📅 Calendrier</button>
        <button :class="{ active: tab === 'actualites' }" @click="tab = 'actualites'">📢 Actualités</button>
        <button :class="{ active: tab === 'galeries' }" @click="tab = 'galeries'">🖼️ Galeries</button>
        <button :class="{ active: tab === 'site' }" @click="tab = 'site'">🌐 Site</button>
        <button :class="{ active: tab === 'admins' }" @click="tab = 'admins'">👥 Admins</button>
      </nav>

      <main class="admin-main">

        <!-- CALENDRIER : fermetures et ouvertures exceptionnelles -->
        <section v-if="tab === 'fermetures'">
          <h2>Calendrier d'ouverture</h2>
          <p class="section-desc">Cliquez sur un jour pour le fermer exceptionnellement, le rouvrir, ou ouvrir la boutique un jour inhabituel. Le site est mis à jour immédiatement. Les jours habituels se règlent dans Site → Calendrier / horaires.</p>

          <AdminCalendar :regles="horairesRegles" :closures="closures" :extras="extras" />

          <details class="dates-details">
            <summary>Voir toutes les dates exceptionnelles à venir ({{ closuresUpcoming.length + extrasUpcoming.length }})</summary>

            <h3>Fermetures exceptionnelles</h3>
            <div class="list">
              <div class="list-item" v-for="c in closuresUpcoming" :key="c.id">
                <span class="item-date">{{ formatDate(c.date) }}</span>
                <span v-if="editingClosure !== c.id" class="item-label" @click="startEditClosure(c)" title="Cliquer pour modifier le motif">{{ c.label || 'Fermeture exceptionnelle' }} ✏️</span>
                <span v-else class="item-label-edit">
                  <input type="text" v-model="editingClosureLabel" class="input-text" @keyup.enter="saveClosureLabel(c)" @keyup.escape="editingClosure = null" />
                  <button class="btn-add" style="padding:5px 10px;font-size:0.85em" @click="saveClosureLabel(c)">✓</button>
                  <button class="btn-delete" @click="editingClosure = null">✕</button>
                </span>
                <button v-if="editingClosure !== c.id" class="btn-delete" @click="deleteClosure(c.id)" title="Rouvrir ce jour">✕</button>
              </div>
              <p class="empty" v-if="closuresUpcoming.length === 0">Aucune fermeture exceptionnelle à venir.</p>
            </div>

            <h3>Ouvertures exceptionnelles</h3>
            <div class="list">
              <div class="list-item" v-for="e in extrasUpcoming" :key="e.id">
                <span class="item-date">{{ formatDate(e.date) }}</span>
                <span class="item-label">✨ Ouverture exceptionnelle<template v-if="extraMotif(e.label)"> · {{ extraMotif(e.label) }}</template><template v-if="e.horaires"> · {{ e.horaires }}</template></span>
                <button class="btn-delete" @click="deleteExtra(e.id)" title="Supprimer">✕</button>
              </div>
              <p class="empty" v-if="extrasUpcoming.length === 0">Aucune ouverture exceptionnelle à venir.</p>
            </div>
          </details>
        </section>

        <!-- ACTUALITÉS -->
        <section v-if="tab === 'actualites'">
          <h2>Encart actualités</h2>
          <p class="section-desc">Cet encart apparaît en haut du site. Laissez vide pour le masquer.</p>

          <div class="form-block">
            <label>Titre</label>
            <input type="text" v-model="actu.titre" placeholder="Ex: Vente spéciale ce samedi !" class="input-text full" />
            <label>Message</label>
            <textarea v-model="actu.message" placeholder="Détails de l'actualité..." class="input-textarea" rows="3"></textarea>
            <label>Type</label>
            <select v-model="actu.type" class="input-select">
              <option value="info">ℹ️ Info</option>
              <option value="warning">⚠️ Avertissement</option>
              <option value="success">✅ Bonne nouvelle</option>
            </select>
            <label class="checkbox-label">
              <input type="checkbox" v-model="actu.visible" />
              Afficher sur le site
            </label>
            <h3 style="margin-top:18px">Bandeau défilant (sous le menu)</h3>
            <label class="checkbox-label">
              <input type="checkbox" :checked="actu.bandeau !== false" @change="actu.bandeau = $event.target.checked" />
              Afficher le bandeau défilant en haut du site (prochaine ouverture)
            </label>
            <label class="checkbox-label">
              <input type="checkbox" :checked="actu.defilant !== false" :disabled="actu.bandeau === false" @change="actu.defilant = $event.target.checked" />
              Y ajouter ce message d'actualité
            </label>
<span class="autosave-msg" :class="actuStatus">
              <template v-if="actuStatus === 'pending' || actuStatus === 'saving'">Enregistrement…</template>
              <template v-else-if="actuStatus === 'saved'">✓ Enregistré, le site est à jour</template>
              <template v-else-if="actuStatus === 'error'">⚠️ Échec de l'enregistrement. <button class="btn-save" @click="actuAutoSave.flush()">Réessayer</button></template>
              <template v-else>Les modifications sont enregistrées automatiquement.</template>
            </span>
          </div>
        </section>

        <!-- GALERIES -->
        <section v-if="tab === 'galeries'">
          <h2>Galerie photos</h2>
          <p class="section-desc">Gérez toutes les photos du site : ajoutez, masquez, modifiez le texte ou supprimez.</p>

          <!-- Bloc ajout photo -->
          <div class="upload-block">
            <h3>➕ Ajouter une photo</h3>
            <div class="form-block" style="margin-top:14px;">
              <label>1. Où vont ces photos ?</label>
              <div class="gallery-choice">
                <button type="button" :class="['gallery-choice-card', { active: upload.gallery === 'boutique' }]" @click="upload.gallery = 'boutique'">
                  <span class="gc-icon">🏬</span>
                  <strong>Boutique</strong>
                  <span>Le magasin : vitrine, rayons, équipe, événements.</span>
                </button>
                <button type="button" :class="['gallery-choice-card', { active: upload.gallery === 'articles' }]" @click="upload.gallery = 'articles'">
                  <span class="gc-icon">👕</span>
                  <strong>Articles</strong>
                  <span>Un vêtement ou un objet en vente. Le fond est retiré automatiquement.</span>
                </button>
              </div>
              <div v-if="bgModelLoading" class="bg-model-info">
                <span class="bg-model-loading">⏳ Chargement modèle de détourage...</span>
              </div>
              <label>2. Choisissez les photos</label>
              <div
                class="drop-zone"
                :class="{ 'drag-over': isDragging }"
                @dragover.prevent="isDragging = true"
                @dragleave.prevent="isDragging = false"
                @drop.prevent="onDrop"
              >
                <input type="file" ref="fileInput" accept="image/*" multiple @change="onFileChange" class="input-file-hidden" id="file-input-upload" />
                <label for="file-input-upload" class="drop-label">
                  <span class="drop-icon">📁</span>
                  <span>Glisser-déposer des photos ici<br>ou <u>cliquer pour choisir</u></span>
                </label>
              </div>
                <div class="upload-previews" v-if="upload.previews.length">
                  <div v-for="(p, i) in upload.previews" :key="i" class="upload-preview-item">
                    <div class="upload-preview-img-wrap">
                      <img :src="p" alt="Aperçu" />
                      <button class="upload-preview-remove" @click="removePreview(i)" title="Retirer cette photo">✕</button>
                    </div>
                    <div class="upload-preview-controls">
                      <input type="text" v-model="upload.alts[i]" :placeholder="'Description ' + (i+1)" class="input-text upload-alt-input" />
                      <label class="upload-bg-toggle">
                        <input type="checkbox" v-model="upload.removeBg[i]" />
                        👕 Sans fond
                      </label>
                    </div>
                  </div>
                </div>
              <div class="upload-actions" v-if="upload.files.length">
                <button class="btn-save" @click="uploadPhoto" :disabled="upload.uploading || !upload.gallery">
                  {{ upload.uploading ? '⏳ Envoi en cours...' : !upload.gallery ? 'Choisissez d\'abord Boutique ou Articles' : '⬆️ Envoyer ' + upload.files.length + ' photo(s) dans ' + (upload.gallery === 'articles' ? 'Articles' : 'Boutique') }}
                </button>
                <button class="btn-cancel" @click="cancelUpload" :disabled="upload.uploading">✕ Annuler</button>
              </div>
              <div class="upload-progress-bar" v-if="upload.uploading">
                <div class="upload-progress-fill" :style="{ width: upload.progress.pct + '%' }"></div>
              </div>
              <span class="upload-progress-label" v-if="upload.uploading">{{ upload.progress.label }}</span>
              <span class="saved-msg" v-if="upload.done">✓ Photo ajoutée !</span>
              <span class="error-msg" v-if="upload.error">{{ upload.error }}</span>
            </div>
          </div>

          <!-- Recherche + filtre galerie -->
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap">
            <div class="search-field" style="flex:1;min-width:180px;position:relative">
              <input type="search" v-model="adminSearch" placeholder="Rechercher par description ou tag" class="input-search" style="width:100%" />
              <button v-if="adminSearch" class="search-clear" @click="adminSearch = ''" title="Effacer">✕</button>
            </div>
            <div class="gallery-tab-filter">
              <button :class="['gtab', adminGalleryFilter === 'all' ? 'active' : '']" @click="adminGalleryFilter = 'all'">Toutes</button>
              <button :class="['gtab', adminGalleryFilter === 'boutique' ? 'active' : '']" @click="adminGalleryFilter = 'boutique'">🏬 Boutique ({{ galleryCounts.boutique }})</button>
              <button :class="['gtab', adminGalleryFilter === 'articles' ? 'active' : '']" @click="adminGalleryFilter = 'articles'">👕 Articles ({{ galleryCounts.articles }})</button>
            </div>
          </div>

          <div class="gallery-warning" v-if="suspectBoutique.length">
            <span>⚠️ <strong>{{ suspectBoutique.length }} photo(s) détourée(s)</strong> sont rangées dans Boutique. Ce sont probablement des articles.</span>
            <button class="btn-save" @click="moveSuspectsToArticles">Les déplacer dans Articles</button>
          </div>

          <!-- Grille unifiée -->
          <div class="gallery-grid" v-if="mergedPhotosFiltered.length">
            <div
              class="gallery-thumb gallery-thumb--clickable"
              v-for="photo in mergedPhotosFiltered"
              :key="photo._key"
              :class="{ inactive: !photo._active }"
              @click="drawerOpen(photo)"
              :title="photo._displayAlt || 'Gérer cette photo'"
            >
              <img :src="photo._srcThumb || photo._src" :alt="photo._displayAlt" loading="lazy" width="320" height="240" />
              <div class="thumb-badges">
                <span class="badge badge-gallery" v-if="photo._gallery">{{ photo._gallery === 'articles' ? '👕 Articles' : '🏬 Boutique' }}</span>
                <span class="badge badge-hidden" v-else>⚠️ non affichée</span>
                <span v-if="photo._raw.removeBg" class="badge badge-nobg">sans fond</span>
                <span v-if="!photo._active" class="badge badge-hidden">masquée</span>
              </div>
            </div>
          </div>
          <p class="empty" v-else>{{ dynamicPhotos.length ? 'Aucun résultat.' : 'Aucune photo pour l\'instant.' }}</p>


          <!-- Photos envoyées avant l'allègement automatique : les réduire une fois pour toutes -->
          <div class="upload-block" style="margin-top:24px">
            <h3>🪶 Alléger les photos déjà en ligne</h3>
            <p class="section-desc">Les nouvelles photos sont réduites automatiquement avant l'envoi (2000 px au plus). Ce bouton fait de même pour les photos déjà en ligne, une seule fois : la galerie se charge bien plus vite, surtout sur téléphone. Les photos déjà légères ne sont pas touchées.</p>
            <button class="btn-save" :disabled="allegement.enCours" @click="allegerPhotosExistantes">{{ allegement.enCours ? 'Allègement en cours…' : 'Alléger les photos' }}</button>
            <p v-if="allegement.message" class="section-desc" role="status" style="margin-top:8px">{{ allegement.message }}</p>
          </div>

          <!-- Zone de danger : suppression massive -->
          <div class="danger-zone">
            <h3>🗑 Zone de danger</h3>
            <p class="section-desc">Supprimer définitivement toutes les photos de la boutique.</p>
            <button class="btn-delete-all" @click="deleteAllDynamicPhotos">🔥 Tout supprimer</button>
          </div>
        </section>

        <!-- SITE (blocs + textes) -->
        <section v-if="tab === 'site'">
          <h2>Contenu du site</h2>
          <p class="section-desc">Modifiez chaque bloc du site. Activez ou désactivez les sections. Les changements sont immédiats.</p>

          <div class="site-bloc" v-for="(bloc, index) in siteBlocs" :key="bloc.id"
            :draggable="bloc.id !== 'header'"
            @dragstart="bloc.id !== 'header' && onDragStart(index)"
            @dragover.prevent="bloc.id !== 'header' && onDragOver(index)"
            @dragend="onDragEnd"
            :class="{ 'drag-over': dragOverIndex === index, 'dragging': dragIndex === index, 'bloc-fixed': bloc.id === 'header' }"
          >
            <!-- En-tête du bloc -->
            <div class="bloc-header" @click="bloc.open = !bloc.open">
              <div class="bloc-header-left">
                <span class="bloc-icon">{{ bloc.icon }}</span>
                <div>
                  <strong class="bloc-title">{{ bloc.label }}</strong>
                  <span class="bloc-desc">{{ bloc.desc }}</span>
                </div>
              </div>
              <div class="bloc-header-right">
                <div class="bloc-reorder" @click.stop v-if="bloc.id !== 'header'">
                  <button class="reorder-btn" @click="moveBlocUp(index)" :disabled="index === 0 || (index === 1 && siteBlocs[0].id === 'header')" title="Monter">↑</button>
                  <button class="reorder-btn" @click="moveBlocDown(index)" :disabled="index === siteBlocs.length - 1" title="Descendre">↓</button>
                </div>
                <label class="visibility-toggle" @click.stop>
                  <input type="checkbox" :checked="isBlocVisible(bloc.id)" @change="toggleBloc(bloc.id)" />
                  <span class="toggle-track">
                    <span class="toggle-thumb"></span>
                  </span>
                  <span class="toggle-text">{{ isBlocVisible(bloc.id) ? 'Visible' : 'Masqué' }}</span>
                </label>
                <label class="nav-toggle" @click.stop v-if="bloc.id !== 'header'">
                  <input type="checkbox" :checked="isBlocInNav(bloc.id)" @change="toggleBlocNav(bloc.id)" />
                  <span class="toggle-track sm">
                    <span class="toggle-thumb"></span>
                  </span>
                  <span class="toggle-text">{{ isBlocInNav(bloc.id) ? 'Menu' : '—' }}</span>
                </label>
                <span class="bloc-chevron">{{ bloc.open ? '▲' : '▼' }}</span>
              </div>
            </div>

            <!-- Contenu éditable (déroulé) -->
            <div class="bloc-body" v-if="bloc.open && bloc.fields && bloc.fields.length && bloc.id !== 'calendrier' && bloc.id !== 'collection'">

              <!-- Éditeur dégradé spécial pour le hero -->
              <div v-if="bloc.id === 'hero'" class="gradient-editor">
                <label class="gradient-label">Présets de dégradés</label>
                <div class="gradient-presets">
                  <button
                    v-for="p in gradientPresets"
                    :key="p.name"
                    class="preset-swatch"
                    :class="{ active: heroBackground(textesValues) === presetCss(p) }"
                    :style="{ background: presetCss(p) }"
                    :title="p.name"
                    @click="applyGradientPreset(p)"
                  ></button>
                </div>
                <div class="gradient-preview" :style="{ background: heroBackground(textesValues) }">
                  <span>Aperçu du dégradé</span>
                </div>
              </div>

              <div class="form-block" v-for="field in bloc.fields" :key="field.id">
                <label>{{ field.label }}</label>

                <!-- Favicon : image de l'onglet du navigateur -->
                <div v-if="field.type === 'favicon'" class="favicon-editor">
                  <select v-model="textesValues.favicon_choix" class="input-select">
                    <option value="boutik">Logo de la P'tite Boutik (propre à la boutique)</option>
                    <option value="brasouverts">Étoile Bras Ouverts (même icône que le site Bras Ouverts)</option>
                    <option value="perso">Mon image</option>
                  </select>
                  <div v-if="textesValues.favicon_choix === 'perso'" class="favicon-perso">
                    <input type="file" accept="image/*" @change="onFaviconFile" />
                    <RecadrageImage v-if="faviconAcadrer" :fichier="faviconAcadrer" @valide="envoyerFavicon" @annule="faviconAcadrer = null" />
                    <span v-if="faviconBusy">Envoi…</span>
                    <span v-if="faviconErr" class="autosave-msg error">{{ faviconErr }}</span>
                    <img v-if="textesValues.favicon_url" :src="textesValues.favicon_url" alt="Aperçu du favicon" width="48" height="48" style="border-radius:8px;border:1px solid #ddd;object-fit:contain" />
                  </div>
                  <small style="color:#777">Image carrée et en couleur conseillée (au moins 128 px). Le changement apparaît à la prochaine ouverture du site.</small>
                </div>
                
                <label v-else-if="field.type === 'toggle'" class="inline-toggle">
                  <input type="checkbox" :checked="textesValues[field.id] !== false && textesValues[field.id] !== 'false'" @change="e => textesValues[field.id] = e.target.checked" />
                  <span class="toggle-track"><span class="toggle-thumb"></span></span>
                  <span class="toggle-text">{{ (textesValues[field.id] !== false && textesValues[field.id] !== 'false') ? 'Visible' : 'Masqué' }}</span>
                </label>

                <!-- Color picker -->
                <div v-else-if="field.type === 'color'" class="color-input-row">
                  <input type="color" :value="textesValues[field.id] || (field.id === 'couleur_fond' ? '#f6efe3' : field.id === 'couleur_texte' ? '#1f2a3a' : field.id === 'couleur_bandeau' ? '#0f6e67' : '#000000')" @input="e => { textesValues[field.id] = e.target.value; onFieldEdited(field.id) }" class="input-color" />
                  <input type="text" v-model="textesValues[field.id]" class="input-text" placeholder="#000000" style="width:110px;flex:none" @input="onFieldEdited(field.id)" />
                  <button v-if="field.id.startsWith('couleur_') && textesValues[field.id]" type="button" class="btn-add-regle" @click="textesValues[field.id] = ''">Couleur d'origine</button>
                  <div class="color-palette">
                    <button
                      v-for="c in COLOR_PALETTE" :key="c"
                      type="button"
                      class="palette-swatch"
                      :style="{ background: c }"
                      :title="c"
                      @click="applyColor(field.id, c)"
                    ></button>
                  </div>
                </div>

                <!-- Number -->
                <input
                  v-else-if="field.type === 'number'"
                  type="number"
                  v-model.number="textesValues[field.id]"
                  @input="onFieldEdited(field.id)"
                  class="input-text"
                  style="width:90px"
                  :placeholder="field.default"
                />

                <!-- List (JSON) -->
                <div v-else-if="field.type === 'list'">
                  <!-- recognition_items special UI -->
                  <div v-if="field.id === 'recognition_items'" class="recognition-admin">
                  <div class="recognition-admin-item" v-for="(item, idx) in (textesValues[field.id] || [])" :key="idx" draggable="true" @dragstart="onRecognitionDragStart(idx)" @dragover.prevent="onRecognitionDragOver(idx)" @drop="onRecognitionDrop(idx)">
                      <div class="recognition-row">
                        <input type="text" v-model="item.text" placeholder="Texte (ex: Partenaire X)" class="input-text full" />
                        <input type="text" v-model="item.icon" @input="item.icon = sanitizeIconInput(item.icon)" placeholder="Icône (emoji)" class="input-text" style="width:120px;margin-left:8px" />
                      </div>
                      <div class="recognition-row" style="align-items:center;margin-top:8px">
                        <div class="recognition-preview" style="width:120px;height:80px;border:1px dashed #ddd;display:flex;align-items:center;justify-content:center;margin-right:8px">
                          <img v-if="item.src" :src="item.src" style="max-width:100%;max-height:100%" />
                          <span v-else style="color:#999;font-size:0.85em">Aucune image</span>
                        </div>
                        <div style="display:flex;gap:8px;align-items:center">
                          <input type="file" accept="image/*" @change="e => onRecognitionFileChange(e, idx)" />
                          <button class="btn-delete" @click="removeRecognitionItem(idx)">Supprimer</button>
                        </div>
                        <div style="margin-left:auto;display:flex;gap:6px">
                          <button class="btn" @click="moveRecognitionUp(idx)" :disabled="idx===0" title="Monter">↑</button>
                          <button class="btn" @click="moveRecognitionDown(idx)" :disabled="idx >= (textesValues[field.id]?.length || 0) - 1" title="Descendre">↓</button>
                        </div>
                      </div>
                    </div>
                    <div style="margin-top:8px">
                      <button class="btn-add-regle" @click="addRecognitionItem">+ Ajouter un élément</button>
                    </div>
                  </div>
                  <textarea v-else class="input-textarea" rows="6" :value="JSON.stringify(textesValues[field.id] || [], null, 2)" @input="e => { try { textesValues[field.id] = JSON.parse(e.target.value) } catch (err) { /* ignore parse errors while typing */ } }"></textarea>
                </div>

                <!-- Textarea (special-case WYSIWYG for mentions_content) -->
                <div v-else-if="field.multiline">
                  <EditeurTexte v-if="field.riche" v-model="textesValues[field.id]" :placeholder="field.default" />
                  <textarea v-else v-model="textesValues[field.id]" class="input-textarea full" :placeholder="field.default" rows="3"></textarea>
                </div>

                <!-- Text par défaut -->
                <input
                  v-else
                  type="text"
                  v-model="textesValues[field.id]"
                  class="input-text full"
                  :placeholder="field.default"
                />
              </div>
              <div class="bloc-actions">
<span class="autosave-msg" :class="textesStatus">
              <template v-if="textesStatus === 'pending' || textesStatus === 'saving'">Enregistrement…</template>
              <template v-else-if="textesStatus === 'saved'">✓ Enregistré, le site est à jour</template>
              <template v-else-if="textesStatus === 'error'">⚠️ Échec de l'enregistrement. <button class="btn-save" @click="textesAutoSave.flush()">Réessayer</button></template>
              <template v-else>Les modifications sont enregistrées automatiquement.</template>
            </span>
              </div>
            </div>
            <div class="bloc-body bloc-no-fields" v-else-if="bloc.open && (!bloc.fields || !bloc.fields.length)">
              <p class="section-desc" style="margin:0">Ce bloc n'a pas de texte modifiable — gérez-le via le toggle Visible/Masqué.</p>
            </div>
            <!-- Corps spécial calendrier/horaires -->
            <div class="bloc-body" v-if="bloc.open && bloc.id === 'calendrier'">
              <p class="horaires-intro">Définissez les jours et semaines d'ouverture. Le calendrier et les cartes horaires sont mis à jour automatiquement.</p>

              <div class="form-block">
                <label>Titre du calendrier</label>
                <input type="text" v-model="horairesTitreCalendrier" class="input-text full" placeholder="Calendrier d'ouverture" />
              </div>
              <div class="form-block">
                <label>Titre de la section horaires</label>
                <input type="text" v-model="horairesTitreSection" class="input-text full" placeholder="Horaires d'ouverture" />
              </div>

              <div class="regle-bloc" v-for="(regle, ri) in horairesRegles" :key="ri">
                <div class="regle-header">
                  <strong>Jour d'ouverture {{ ri + 1 }}</strong>
                  <button class="btn-remove-regle" @click="removeRegle(ri)" title="Supprimer">✕</button>
                </div>
                <div class="regle-row">
                  <label>Emoji :</label>
                  <input type="text" v-model="regle.emoji" class="regle-emoji" placeholder="📅" maxlength="2" />
                </div>
                <div class="regle-row">
                  <label>Jour :</label>
                  <select :value="regle.jour" @change="e => updateRegleJour(regle, e.target.value)" class="regle-select">
                    <option v-for="j in JOURS_OPTIONS" :key="j.num" :value="j.num">{{ j.label }}</option>
                  </select>
                </div>
                <div class="regle-row">
                  <label>Semaines du mois :</label>
                  <div class="semaines-btns">
                    <button
                      v-for="s in SEMAINES_OPTIONS" :key="s.num"
                      :class="['semaine-btn', { active: regle.semaines.includes(s.num) }]"
                      @click="toggleSemaine(regle, s.num)"
                    >{{ s.label }}</button>
                  </div>
                </div>
                <div class="regle-row">
                  <label>Couleur :</label>
                  <input type="color" v-model="regle.color" class="regle-color" />
                  <span class="color-hex">{{ regle.color }}</span>
                  <div class="color-palette">
                    <button
                      v-for="c in COLOR_PALETTE" :key="c"
                      type="button"
                      class="palette-swatch"
                      :style="{ background: c }"
                      :title="c"
                      @click="applyRegleColor(regle, c)"
                    ></button>
                  </div>
                </div>
                <div class="regle-row">
                  <label>Texte affiché dans la carte horaires :</label>
                  <input type="text" v-model="regle.texte_jours" class="input-text full" placeholder="ex: Les 1ers et 3èmes mercredis du mois" />
                </div>
              </div>

              <button class="btn-add-regle" @click="addRegle">+ Ajouter un jour d'ouverture</button>

              <div class="form-block" style="margin-top:18px">
                <label>Plage horaire</label>
                <input type="text" v-model="horairesPlageTxt" class="input-text full" placeholder="10h00 – 17h30 sans interruption" />
              </div>
              <div class="form-block">
                <label>Texte accueil bénévoles</label>
                <input type="text" v-model="horairesBenevoles" class="input-text full" placeholder="Accueil par une équipe de bénévoles..." />
              </div>

              <div class="bloc-actions">
                <span class="autosave-msg" :class="horairesStatus">
                  <template v-if="horairesStatus === 'pending' || horairesStatus === 'saving'">Enregistrement…</template>
                  <template v-else-if="horairesStatus === 'saved'">✓ Enregistré, le site est à jour</template>
                  <template v-else-if="horairesStatus === 'error'">⚠️ Échec de l'enregistrement. <button class="btn-save" @click="saveHoraires">Réessayer</button></template>
                  <template v-else>Les modifications sont enregistrées automatiquement.</template>
                </span>
              </div>

              <!-- Aperçu calendrier -->
              <div class="cal-preview">
                <h4>Aperçu — prochaines ouvertures calculées</h4>
                <div class="cal-preview-grid">
                <div
                  v-for="d in calPreview" :key="d.iso"
                  class="cal-preview-item"
                  :style="{ borderLeftColor: d.color || '#1BA9A8', color: d.color || '#1BA9A8' }"
                >
                  <span class="cal-day">{{ d.day }}</span>
                  <span class="cal-date">{{ d.label }}</span>
                </div>
                </div>
              </div>
            </div>

            <!-- Bloc spécial Products -->
            <div class="bloc-body" v-if="bloc.open && bloc.id === 'collection'">
              <!-- Champs textes standards -->
              <div class="form-block" v-for="field in bloc.fields" :key="field.id">
                <label>{{ field.label }}</label>
                <input type="text" v-model="textesValues[field.id]" class="input-text full" :placeholder="field.default" />
              </div>

              <!-- Liste produits -->
              <div class="form-block" style="margin-top:16px">
                <label>Produits proposés</label>
                <div class="items-list">
                  <div class="items-row" v-for="(item, i) in textesValues.products_items" :key="i">
                    <input type="text" v-model="item.texte" class="input-text full" placeholder="Description du produit" />
                    <button class="btn-remove-regle" @click="textesValues.products_items.splice(i,1)" title="Supprimer">✕</button>
                  </div>
                </div>
                <button class="btn-add-regle" style="margin-top:8px" @click="textesValues.products_items.push({ texte: '' })">+ Ajouter un produit</button>
              </div>

              <!-- Marques -->
              <div class="form-block" style="margin-top:16px">
                <label>Marques (une par ligne : le site en fait une phrase)</label>
                <textarea
                  class="input-textarea full"
                  rows="4"
                  :value="textesValues.products_brands.join('\n')"
                  @input="e => textesValues.products_brands = e.target.value.split('\n').map(s => s.trim()).filter(Boolean)"
                  placeholder="Sergent Major&#10;Okaidi&#10;Jacadi..."
                ></textarea>
              </div>

              <div class="bloc-actions" style="margin-top:18px">
<span class="autosave-msg" :class="textesStatus">
              <template v-if="textesStatus === 'pending' || textesStatus === 'saving'">Enregistrement…</template>
              <template v-else-if="textesStatus === 'saved'">✓ Enregistré, le site est à jour</template>
              <template v-else-if="textesStatus === 'error'">⚠️ Échec de l'enregistrement. <button class="btn-save" @click="textesAutoSave.flush()">Réessayer</button></template>
              <template v-else>Les modifications sont enregistrées automatiquement.</template>
            </span>
              </div>
            </div>
          </div>
        </section>

        <!-- ADMINS -->
        <section v-if="tab === 'admins'">
          <h2>Administrateurs autorisés</h2>
          <p class="section-desc">Emails Google autorisés à accéder à cette interface.</p>

          <div class="form-row">
            <input type="email" v-model="newAdminEmail" placeholder="adresse@gmail.com" class="input-text" />
            <button class="btn-add" @click="addAdmin" :disabled="!newAdminEmail">Ajouter</button>
          </div>

          <div class="list">
            <div class="list-item" v-for="a in adminList" :key="a.id">
              <span class="item-label">{{ a.email }}</span>
              <button class="btn-delete" @click="deleteAdmin(a.id)" :disabled="a.email === user.email">✕</button>
            </div>
          </div>
        
          <h2 style="margin-top:32px">Sauvegarde</h2>
          <p class="section-desc">Télécharge un fichier avec tout le contenu du site : horaires, textes, actualité, fermetures, ouvertures exceptionnelles, liste des photos et des admins. Les images elles-mêmes restent sur le serveur de photos. À faire de temps en temps, et avant tout gros changement. Gardez le fichier en lieu sûr.</p>
          <button class="btn-save" @click="downloadBackup" :disabled="backupBusy">{{ backupBusy ? '⏳ Préparation…' : '💾 Télécharger une sauvegarde' }}</button>
          <span class="error-msg" v-if="backupError">{{ backupError }}</span>
        </section>

      </main>
    </div>

    <!-- Photo drawer -->
    <Teleport to="body">
      <div v-if="drawerPhoto" class="photo-drawer-overlay" @click.self="drawerClose">
        <div class="photo-drawer" role="dialog" aria-modal="true">
          <div class="drawer-header">
            <button class="drawer-suggest" @click="suggestFor" :disabled="suggestLoading" title="Suggestions IA (description + tags)">
              {{ suggestLoading ? '⏳' : '✨' }} Suggérer
            </button>
            <button class="drawer-close" @click="drawerClose" aria-label="Fermer">✕</button>
          </div>
          <div class="drawer-img-wrap">
            <button class="drawer-nav drawer-nav-prev" @click="drawerPrev" aria-label="Photo précédente" title="← Photo précédente">‹</button>
            <img :src="drawerPhoto._src" :alt="drawerPhoto._displayAlt" class="drawer-img" />
            <button class="drawer-nav drawer-nav-next" @click="drawerNext" aria-label="Photo suivante" title="Photo suivante →">›</button>
          </div>
          <div class="drawer-counter">{{ drawerIndex + 1 }} / {{ mergedPhotos.length }}</div>
          <div v-if="suggestError" class="drawer-suggest-error">{{ suggestError }}</div>
          <div class="drawer-controls">
            <!-- Visible -->
            <label class="drawer-row toggle-row">
              <input type="checkbox" :checked="drawerPhoto._active" @change="toggleDynamicPhoto(drawerPhoto._raw)" />
              <span>{{ drawerPhoto._active ? 'Visible sur le site' : 'Masquée' }}</span>
            </label>

            <!-- Galerie -->
            <div class="drawer-row">
              <span class="drawer-label">Galerie</span>
              <div class="drawer-radio-group">
                <label :class="['drawer-radio', drawerPhoto._gallery === 'boutique' ? 'active' : '']">
                  <input type="radio" :value="'boutique'" :checked="drawerPhoto._gallery === 'boutique'" @change="changePhotoGallery(drawerPhoto._raw, 'boutique')" />
                  🏬 Boutique
                </label>
                <label :class="['drawer-radio', drawerPhoto._gallery === 'articles' ? 'active' : '']">
                  <input type="radio" :value="'articles'" :checked="drawerPhoto._gallery === 'articles'" @change="changePhotoGallery(drawerPhoto._raw, 'articles')" />
                  👕 Articles
                </label>
              </div>
            </div>

            <!-- Fond -->
            <div class="drawer-row">
              <span class="drawer-label">Fond</span>
              <button
                class="drawer-btn"
                :class="drawerPhoto._raw.removeBg ? 'btn-outline-active' : 'btn-outline'"
                @click="toggleRemoveBg(drawerPhoto._raw)"
                :disabled="processingBgId === drawerPhoto._key"
              >
                {{ processingBgId === drawerPhoto._key ? '⏳ En cours…' : (drawerPhoto._raw.removeBg ? '↩️ Restaurer original' : '✂️ Supprimer le fond') }}
              </button>
            </div>

            <!-- Description -->
            <div class="drawer-row drawer-col">
              <span class="drawer-label">Description</span>
              <div style="display:flex;gap:6px;align-items:center;width:100%">
                <input
                  type="text"
                  :value="altDraft[drawerPhoto._key] ?? drawerPhoto._displayAlt"
                  @input="onAltInput(drawerPhoto._key, $event.target.value)"
                  @change="onAltSave(drawerPhoto)"
                  class="input-text"
                  placeholder="Description de la photo"
                  style="flex:1"
                />
                <span v-if="altSavedKey === drawerPhoto._key" style="color:var(--primary-teal);font-size:0.9em">✓</span>
              </div>
            </div>

            <!-- Tags -->
            <div class="drawer-row drawer-col">
              <span class="drawer-label">Tags</span>
              <input
                type="text"
                :value="tagDraft[drawerPhoto._key] ?? (drawerPhoto._raw.tags ? (Array.isArray(drawerPhoto._raw.tags) ? drawerPhoto._raw.tags.join(', ') : drawerPhoto._raw.tags) : '')"
                @input="onTagInput(drawerPhoto._key, $event.target.value)"
                @blur="onTagSave(drawerPhoto)"
                class="input-text"
                placeholder="ex: robe, coton, été"
                style="width:100%"
              />
            </div>

            <!-- Retouche manuelle -->
            <div class="drawer-row">
              <span class="drawer-label">Retouche</span>
              <button class="drawer-btn btn-outline" @click="eraserOpen = true">✂️ Retoucher manuellement</button>
            </div>

            <!-- Supprimer -->
            <div class="drawer-row drawer-danger">
              <button class="btn-delete-photo" @click="drawerDelete">🗑 Supprimer cette photo</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Eraser modal -->
    <Teleport to="body">
      <PhotoEraser
        v-if="eraserOpen && drawerPhoto"
        :src="drawerPhoto._src"
        :original-src="drawerPhoto._raw.originalUrl || null"
        @save="onEraserSave"
        @cancel="eraserOpen = false"
      />
    </Teleport>
  </div>
</template>

<script setup>
import { BASE } from '../chemin.js'
import { allegerImage } from '../allegerImage.js'
import { HERO_PRESETS, heroBackground } from '../composables/heroGradient.js'
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import PhotoEraser from './PhotoEraser.vue'
import EditeurTexte from './EditeurTexte.vue'
import RecadrageImage from './RecadrageImage.vue'
import AdminCalendar from './AdminCalendar.vue'
import { removeBackground } from '@imgly/background-removal'
import { effectiveGallery } from '../composables/photoGallery.js'
import { useAutoSave } from '../composables/useAutoSave.js'

// Détourage : IMG.LY background-removal (isnet, optimisé ORT-Web, CDN hébergé).
// API simple : await imglyRemoveBackground(imageData, config) → Blob PNG.
// Pas de gestion ONNX manuelle, détourage en Web Worker, GPU si dispo.
const bgModelLoading = ref(false)

// File d'attente pour sérialiser les détourages (un seul à la fois).
// imgly gère le Web Worker et la réentrance interne, mais on évite les
// appels simultanés pour stabiliser la mémoire et les téléchargements du modèle.
let _bgQueue = Promise.resolve()

function queueBgRemoval(file) {
  const task = _bgQueue.then(async () => {
    bgModelLoading.value = true
    try {
      const blob = await removeBackground(file, {
        model: 'isnet', // isnet haute qualité pour vêtements/objets
        device: 'gpu', // utilise WebGPU si dispo, sinon WASM
        output: { type: 'foreground' } // juste l'objet, fond transparent
      })
      return blob
    } finally {
      bgModelLoading.value = false
    }
  })
  // La file continue même si une tâche échoue
  _bgQueue = task.catch(() => {})
  return task
}

async function clearBgModelCache() {
  // imgly stocke le modèle en cache navigateur (IndexedDB) automatiquement.
  // Pas d'API pour vider, mais recharger la page forcera un re-téléchargement si le cache est corrompu.
  alert('Cache géré automatiquement. Rechargez la page pour forcer un re-téléchargement.')
}
import { signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged, getRedirectResult } from 'firebase/auth'
import {
  collection, doc, getDocs, getDoc, addDoc, deleteDoc, setDoc, updateDoc, onSnapshot, query, orderBy
} from 'firebase/firestore'
// Photos : stockées par le site lui-même (/boutik/stockage, fonction du projet Cloudflare Bras Ouverts, même
// origine que l'admin). En local (vite) ou sur l'ancienne adresse de la boutique, il n'y a pas de fonction :
// on passe par l'ancien Worker, qui partage le même espace KV tant qu'il existe.
const ANCIEN_WORKER = 'https://petite-boutik-storage.belletonv.workers.dev'
const HORS_SITE = /(^|\.)petite-boutik-solidaire\.pages\.dev$|^localhost$|^127\./.test(window.location.hostname)
const STORAGE_WORKER = HORS_SITE ? ANCIEN_WORKER : window.location.origin + '/boutik/stockage'
// Adresse en ligne du site (bouton « Voir le site », aperçu)
const SITE_EN_LIGNE = HORS_SITE ? 'https://bras-ouverts.pages.dev' : window.location.origin
// Photo hébergée par le stockage de la boutique (ancienne adresse du Worker ou nouvelle du site)
const estPhotoStockee = (url) => typeof url === 'string' && (url.startsWith(ANCIEN_WORKER + '/files/') || /^https?:\/\/[^/]+\/boutik\/stockage\/files\//.test(url))

// Jeton de connexion de l'admin, exigé par le Worker pour toute écriture
async function authHeaders() {
  const u = auth.currentUser
  return u ? { Authorization: `Bearer ${await u.getIdToken()}` } : {}
}

async function uploadToWorker(file) {
  const formData = new FormData()
  const brut = file instanceof File ? file : new File([file], 'image.png', { type: file.type || 'image/png' })
  // Photo allégée avant l'envoi (≤ 2000 px, JPEG ou WebP) : la galerie charge bien plus vite
  const f = await allegerImage(brut)
  formData.append('file', f)
  const res = await fetch(`${STORAGE_WORKER}/upload`, { method: 'POST', body: formData, headers: await authHeaders() })
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`)
  const data = await res.json()
  return data.url
}

async function deleteFromWorker(url) {
  const key = url.split('/files/').pop()
  if (!key) return
  await fetch(`${STORAGE_WORKER}/files/${key}`, { method: 'DELETE', headers: await authHeaders() }).catch(() => {})
}

import { auth, googleProvider, db } from '../firebase.js'
import { ADMIN_EMAILS } from '../admins.js'
import { buildOpeningDates, isoDate, extraMotif } from '../composables/openingDates.js'

const user = ref(null)
const isAdmin = ref(false)
const loading = ref(false)
const error = ref('')
const avatarLoadError = ref(false)
const tab = ref('fermetures')

// Preview iframe
const showPreview = ref(false)
const previewMode = ref('deployed')
const previewTs = ref(0)
const previewSrc = computed(() => {
  const base = (previewMode.value === 'local' ? 'http://localhost:5173' : SITE_EN_LIGNE) + BASE
  return base + '?t=' + previewTs.value
})
const refreshPreview = () => { previewTs.value = Date.now() }
const togglePreviewMode = () => {
  previewMode.value = previewMode.value === 'local' ? 'deployed' : 'local'
  refreshPreview()
}

// Drag & drop blocs
const dragIndex = ref(null)
const dragOverIndex = ref(null)
const saveBlocsOrder = async () => {
  const order = siteBlocs.value.filter(b => b.id !== 'header').map(b => b.id)
  const existingSnap = await getDoc(doc(db, 'config', 'blocs'))
  const existing = existingSnap.exists() ? existingSnap.data() : {}
  await setDoc(doc(db, 'config', 'blocs'), { ...existing, _order: order })
}

const onDragStart = (i) => { dragIndex.value = i }
const onDragOver = (i) => { dragOverIndex.value = i }
const onDragEnd = () => {
  if (dragIndex.value !== null && dragOverIndex.value !== null && dragIndex.value !== dragOverIndex.value) {
    const arr = [...siteBlocs.value]
    const [moved] = arr.splice(dragIndex.value, 1)
    arr.splice(dragOverIndex.value, 0, moved)
    siteBlocs.value = arr
    saveBlocsOrder()
  }
  dragIndex.value = null
  dragOverIndex.value = null
}
const moveBlocUp = (i) => {
  if (i === 0) return
  if (siteBlocs.value[i].id === 'header') return
  const arr = [...siteBlocs.value];
  [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]
  siteBlocs.value = arr
  saveBlocsOrder()
}
const moveBlocDown = (i) => {
  if (i === siteBlocs.value.length - 1) return
  if (siteBlocs.value[i].id === 'header') return
  const arr = [...siteBlocs.value];
  [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]
  siteBlocs.value = arr
  saveBlocsOrder()
}

// Présets dégradés
const gradientPresets = [
  ...HERO_PRESETS,
  { name: 'Teal → Coral (ancien défaut)', start: '#1BA9A8', end: '#E95E5E' },
  { name: 'Coral → Teal', start: '#E95E5E', end: '#1BA9A8' },
  { name: 'Teal → Beige', start: '#1BA9A8', end: '#F5E6D3' },
  { name: 'Coral → Beige', start: '#E95E5E', end: '#F5E6D3' },
  { name: 'Violet → Rose', start: '#7C3AED', end: '#F472B6' },
  { name: 'Bleu → Cyan', start: '#1D4ED8', end: '#06B6D4' },
  { name: 'Vert → Teal', start: '#059669', end: '#1BA9A8' },
  { name: 'Marron → Beige', start: '#8B6F47', end: '#F5E6D3' },
]
const presetCss = (p) => p.css || `linear-gradient(${textesValues.value.hero_gradient_angle || 135}deg, ${p.start} 0%, ${p.end} 100%)`
const applyGradientPreset = (p) => {
  if (p.css) {
    textesValues.value.hero_gradient_css = p.css
  } else {
    textesValues.value.hero_gradient_css = ''
    textesValues.value.hero_gradient_start = p.start
    textesValues.value.hero_gradient_end = p.end
  }
}
// Une couleur ou un angle réglé à la main remplace le préset choisi
const onFieldEdited = (fieldId) => {
  if (fieldId.startsWith('hero_gradient_')) textesValues.value.hero_gradient_css = ''
}

// Fermetures
const closures = ref([])

// Actualités
const actu = ref({ titre: '', message: '', type: 'info', visible: false })

// Blocs du site — structure style Wix
const blocsState = ref({})  // { hero: { visible: true }, about: { visible: true }, ... }

const BLOCS_DEFAULTS = {
  hero: true, about: true, carousel: true,
  collection: true, association: true, calendrier: true,
  engagement: true, contact: true, social: true,
  header: true,
}

const isBlocVisible = (id) => {
  if (blocsState.value[id] === undefined) return BLOCS_DEFAULTS[id] ?? true
  return blocsState.value[id].visible !== false
}

const toggleBloc = async (id) => {
  const newVal = !isBlocVisible(id)
  blocsState.value[id] = { ...(blocsState.value[id] || {}), visible: newVal }
  await setDoc(doc(db, 'config', 'blocs'), blocsState.value)
}

const isBlocInNav = (id) => {
  if (blocsState.value[id] === undefined) return true
  return blocsState.value[id].showInNav !== false
}

const toggleBlocNav = async (id) => {
  const newVal = !isBlocInNav(id)
  blocsState.value[id] = { ...(blocsState.value[id] || {}), showInNav: newVal }
  await setDoc(doc(db, 'config', 'blocs'), blocsState.value)
}

const loadBlocs = () => {
  onSnapshot(doc(db, 'config', 'blocs'), snap => {
    if (snap.exists()) {
      blocsState.value = snap.data()
      // Réordonner siteBlocs selon l'ordre sauvegardé
      const order = snap.data()._order
      if (Array.isArray(order) && order.length) {
        siteBlocs.value = [...siteBlocs.value].sort((a, b) => {
          const ia = order.indexOf(a.id)
          const ib = order.indexOf(b.id)
          if (ia === -1) return 1
          if (ib === -1) return -1
          return ia - ib
        })
      }
    }
  })
}

  // Textes (valeurs en direct)
  const textesValues = ref({
  hero_tagline: '',
  about_titre: '',
  about_texte: '',
  horaires_texte: '',
  association_texte: '',
  association_titre: '',
  dons_texte: '',
  dons_texte2: '',
  dons_titre: '',
  dons_acceptes: '',
  dons_refuses: '',
  dons_visible: true,
  // Header
  header_titre: '',
  header_tagline: '',
  favicon_choix: 'boutik',
  favicon_url: '',
  couleur_fond: '',
  galerie_articles: false,
  couleur_texte: '',
  couleur_bandeau: '',
  // Hero dégradé
  hero_gradient_start: '#1BA9A8',
  hero_gradient_end: '#E95E5E',
  hero_gradient_angle: 135,
  hero_gradient_css: '',
  // Hero boutons
  hero_btn1_label: 'Voir les horaires',
  hero_btn1_visible: true,
  hero_btn2_label: 'Nous contacter',
  hero_btn2_visible: true,
  // Contact
  contact_address: '',
  contact_titre: '',
  contact_ecrire: '',
  contact_phone: '',
  contact_phone_raw: '',
  contact_map_url: '',
  // Social
  social_facebook_url: '',
  social_titre: '',
  social_facebook_handle: '',
  social_instagram_url: '',
  social_instagram_handle: '',
  // Engagement
  engagement_quote: '',
  engagement_titre: '',
  // Products
  products_titre: '',
  products_sous: '',
  products_marques_titre: '',
  products_tarifs_titre: '',
  products_bienvenue: '',
  products_items: [],
  products_brands: [],
  products_prices: [],
  recognition_items: [],
  // Sticky bottom bar
  sticky_phone: '06 20 70 54 96',
  sticky_phone_raw: '0620705496',
  sticky_address: '2 rue Jean-Monnet, Morlaix',
  sticky_hours: '1er/3e mer. & sam. 10h-17h30',
})

// Définition des blocs avec leurs champs éditables
const siteBlocs = ref([
  {
    id: 'header', icon: '🏷️', label: 'En-tête, couleurs et mentions légales', open: false, saved: false,
    desc: 'Nom de la boutique, couleurs du fond, des textes et du bandeau, mentions légales',
    fields: [
      { id: 'header_titre', label: 'Titre principal', multiline: false, default: 'La P\'tite Boutik Solidaire' },
      { id: 'header_tagline', label: 'Sous-titre', multiline: false, default: 'Association Bras Ouverts de Morlaix' },
      { id: 'favicon_choix', label: 'Favicon (petite icône de l’onglet du navigateur)', type: 'favicon', default: 'boutik' },
      // Couleurs (thème clair ; vide = couleur d'origine)
      { id: 'couleur_fond', label: 'Couleur du fond de la page', type: 'color', default: '' },
      { id: 'couleur_texte', label: 'Couleur des textes', type: 'color', default: '' },
      { id: 'couleur_bandeau', label: 'Couleur du bandeau défilant (par défaut : turquoise de « Solidaire » dans le titre)', type: 'color', default: '' },
      // Mentions légales (lien discret en bas de page)
      { id: 'mentions_title', label: 'Mentions légales — titre', multiline: false, default: '✅ Mentions légales – La P’tite Boutik Solidaire' },
      { id: 'mentions_content', label: 'Mentions légales — contenu', multiline: true, riche: true, default: '' },
    ]
  },
  {
    id: 'about', icon: '📖', label: 'À propos', open: false, saved: false,
    desc: 'Texte de présentation de la boutique',
    fields: [
      { id: 'about_titre', label: 'Titre de section', multiline: false, default: 'À propos' },
      { id: 'about_texte', label: 'Texte À propos', multiline: true, riche: true, default: "La P'tite Boutik Solidaire ouvre ses portes au 2, rue Jean-Monnet à Morlaix. Portée par l'Association Bras Ouverts de Morlaix, l'objectif de ce nouveau lieu est d'encourager le recyclage, de favoriser la convivialité à travers la mode enfantine responsable et d'aider les familles." }]
  },
  {
    id: 'carousel', icon: '🖼️', label: 'Galerie photos', open: false, saved: false,
    desc: 'Photos de la boutique en aperçu (gérez les photos dans Galeries)',
    fields: [
      { id: 'galerie_articles', label: "Afficher aussi les photos d'articles (vêtements seuls)", type: 'toggle', default: false },
    ]
  },
  {
    id: 'collection', icon: '🏷️', label: 'Ce que nous proposons', open: false, saved: false,
    desc: 'Titre, liste de ce que propose la boutique, marques',
    fields: [
      { id: 'products_titre', label: 'Titre de section', multiline: false, default: 'Ce que nous proposons' },
      { id: 'products_sous', label: 'Sous-titre', multiline: false, default: 'Vêtements de seconde main en excellent état :' },
      { id: 'products_marques_titre', label: 'Début de la phrase des marques', multiline: false, default: 'On y trouve de belles marques' },
      { id: 'products_bienvenue', label: 'Phrase de bienvenue', multiline: false, default: 'Soyez les bienvenu(e)s !' },
    ]
  },
  {
    id: 'dons', icon: '🎁', label: 'Dons', open: false, saved: false,
    desc: 'Comment donner à la boutique (rubrique « Dons », aussi dans le menu)',
    fields: [
      { id: 'dons_titre', label: 'Titre de section', multiline: false, default: 'Vous souhaitez donner ?' },
      { id: 'dons_texte', label: 'Texte (1er paragraphe)', multiline: true, riche: true, default: "Nous acceptons avec gratitude vos dons de vêtements enfants (0-10 ans) en bon état, chaussures, matériel de puériculture et vêtements pour futures mamans." },
      { id: 'dons_texte2', label: 'Texte (2e paragraphe)', multiline: true, riche: true, default: "Apportez vos dons directement à la boutique aux horaires d'ouverture." },
      { id: 'dons_acceptes', label: 'Ce que nous acceptons', multiline: true, riche: true, default: 'Vêtements enfants (0-10 ans) en bon état, chaussures propres, matériel de puériculture propre et non endommagé, vêtements de maternité.' },
      { id: 'dons_refuses', label: 'Ce que nous ne pouvons pas prendre', multiline: true, riche: true, default: "Vêtements très usés ou tachés, sièges auto anciens ou non contrôlés, articles cassés ou dangereux, produits d'hygiène entamés." },
    ]
  },
  {
    id: 'calendrier', icon: '📅', label: 'Calendrier', open: false, saved: false,
    desc: 'Prochaines dates d\'ouverture (gérez les fermetures dans Fermetures)',
    fields: [{ id: 'horaires_texte', label: 'Horaires (affiché dans Horaires)', multiline: false, default: '10h00 – 17h30 sans interruption' }]
  },
  {
    id: 'contact', icon: '📍', label: 'Contact', open: false, saved: false,
    desc: 'Adresse, téléphone, lien Google Maps, encart « Nous écrire »',
    fields: [
      { id: 'contact_titre', label: 'Titre de section', multiline: false, default: 'Nous trouver et nous écrire' },
      { id: 'contact_ecrire', label: 'Texte de l’encart « Nous écrire »', multiline: true, riche: true, default: 'Une question sur la boutique ou un don ? Laissez-nous un message.' },
      { id: 'contact_address', label: 'Adresse', multiline: false, default: '2 rue Jean-Monnet, 29600 Morlaix' },
      { id: 'contact_phone', label: 'Téléphone (affichage)', multiline: false, default: '06 20 70 54 96' },
      { id: 'contact_phone_raw', label: 'Téléphone (pour lien tel:)', multiline: false, default: '0620705496' },
      { id: 'contact_map_url', label: 'URL embed Google Maps', multiline: true, default: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2688.5!2d-3.8275!3d48.5775!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2s2+Rue+Jean+Monnet%2C+29600+Morlaix!5e0!3m2!1sfr!2sfr!4v1700000000000' },
    ]
  },
  {
    id: 'social', icon: '📱', label: 'Réseaux sociaux', open: false, saved: false,
    desc: 'Liens Facebook / Instagram',
    fields: [
      { id: 'social_titre', label: 'Titre de section', multiline: false, default: 'Suivez-nous !' },
      { id: 'social_facebook_url', label: 'URL Facebook', multiline: false, default: 'https://www.facebook.com/people/La-Ptite-Boutik-Solidaire-Morlaix/61581840912607/' },
      { id: 'social_facebook_handle', label: 'Nom affiché Facebook', multiline: false, default: 'La P\'tite Boutik Solidaire' },
      { id: 'social_instagram_url', label: 'URL Instagram', multiline: false, default: 'https://www.instagram.com/la_ptite_boutik_morlaix/' },
      { id: 'social_instagram_handle', label: 'Nom affiché Instagram', multiline: false, default: '@la_ptite_boutik_morlaix' },
    ]
  },
])

const DEFAULT_PRODUCTS_ITEMS = [
  { emoji: '👕', texte: 'Vêtements pour les enfants de 0 à 10 ans' },
  { emoji: '👟', texte: 'Chaussures' },
  { emoji: '🧸', texte: "Jouets, tapis d'éveil, livres" },
  { emoji: '🛒', texte: 'Matériel de puériculture (poussettes, siège auto, écharpe de portage, chaise haute…)' },
  { emoji: '🤱', texte: 'Vêtements pour futures mamans' },
]
const DEFAULT_PRODUCTS_BRANDS = ['Sergent Major','Okaidi','Jacadi','Vert Baudet','IKKS','Du Pareil au Même','Petit Bateau','Terre de Marins','Nike','…']
const DEFAULT_PRODUCTS_PRICES = [
  { label: 'Hauts', price: '1,00 €' },
  { label: 'Bas', price: '1,50 €' },
  { label: 'Chaussures', price: '2,00 €' },
]

const loadTextes = () => {
  onSnapshot(doc(db, 'config', 'textes'), snap => {
    if (textesAutoSave.isDirty()) return
    if (snap.exists()) {
      const data = snap.data()
      Object.keys(textesValues.value).forEach(k => {
        if (data[k] !== undefined) textesValues.value[k] = data[k]
      })
      // If mentions_content is present, keep it; otherwise, set default content
      if (!data.mentions_content && !textesValues.value.mentions_content) {
        textesValues.value.mentions_content = ''
      }
      // Fallbacks pour les tableaux si non encore enregistrés
  if (!textesValues.value.products_items || !textesValues.value.products_items.length)
        textesValues.value.products_items = JSON.parse(JSON.stringify(DEFAULT_PRODUCTS_ITEMS))
      if (!textesValues.value.products_brands || !textesValues.value.products_brands.length)
        textesValues.value.products_brands = [...DEFAULT_PRODUCTS_BRANDS]
      if (!textesValues.value.products_prices || !textesValues.value.products_prices.length)
        textesValues.value.products_prices = JSON.parse(JSON.stringify(DEFAULT_PRODUCTS_PRICES))
      if (!textesValues.value.recognition_items || !textesValues.value.recognition_items.length)
        textesValues.value.recognition_items = [
          { text: 'À la une dans la presse locale', icon: '📰', src: '/documents/PHOTO-2026-05-02-21-17-283.jpg' }
        ]
    }
    textesAutoSave.markSaved()
  })
}

// Favicon personnalisé : envoyé comme les autres images, l'adresse est enregistrée dans config/textes.
const faviconBusy = ref(false)
const faviconErr = ref('')
const faviconAcadrer = ref(null)
const onFaviconFile = (e) => {
  const f = e.target.files && e.target.files[0]
  e.target.value = ''
  faviconErr.value = ''
  faviconAcadrer.value = f && /^image\/(png|jpeg|webp|avif)$/i.test(f.type) ? f : null
  if (f && !faviconAcadrer.value) faviconErr.value = 'Format non pris en charge : utilisez une image PNG, JPEG ou WebP.'
}
// Image recadrée (carré 256 px) : envoyée comme les autres images, l'adresse est enregistrée dans config/textes.
const envoyerFavicon = async (fichier) => {
  faviconAcadrer.value = null
  faviconBusy.value = true; faviconErr.value = ''
  try { textesValues.value.favicon_url = await uploadToWorker(fichier) }
  catch (err) { console.warn('upload favicon error', err); faviconErr.value = "L'image n'a pas pu être envoyée. Réessayez." }
  finally { faviconBusy.value = false }
}

const onRecognitionFileChange = async (e, idx) => {
  const f = e.target.files && e.target.files[0]
  if (!f) return
  try {
    const url = await uploadToWorker(f)
    if (!textesValues.value.recognition_items) textesValues.value.recognition_items = []
    textesValues.value.recognition_items[idx].src = url
  } catch (err) {
    console.warn('upload recognition image error', err)
  }
}

const addRecognitionItem = () => {
  if (!textesValues.value.recognition_items) textesValues.value.recognition_items = []
  textesValues.value.recognition_items.push({ text: '', icon: '', src: '' })
}

const removeRecognitionItem = (idx) => {
  textesValues.value.recognition_items.splice(idx, 1)
}

const moveRecognitionUp = (idx) => {
  if (idx <= 0) return
  const arr = textesValues.value.recognition_items
  ;[arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]
}

const moveRecognitionDown = (idx) => {
  const arr = textesValues.value.recognition_items
  if (idx >= arr.length - 1) return
  ;[arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]
}

// drag & drop reorder helpers
let _dragIndex = null
const onRecognitionDragStart = (i) => { _dragIndex = i }
const onRecognitionDragOver = (i) => { /* noop for now */ }
const onRecognitionDrop = (i) => {
  if (_dragIndex === null) return
  const arr = textesValues.value.recognition_items
  const [moved] = arr.splice(_dragIndex, 1)
  arr.splice(i, 0, moved)
  _dragIndex = null
}

// sanitize icon input to allow only emoji/short text (strip tags)
const sanitizeIconInput = (s) => {
  if (!s) return ''
  return String(s).replace(/<[^>]*>/g, '').slice(0, 8)
}

// Textes du site : enregistrement automatique, seuls les champs modifiés sont envoyés
const textesAutoSave = useAutoSave(() => textesValues.value, (current, previous) => {
  const changed = {}
  for (const k of Object.keys(current)) {
    if (JSON.stringify(current[k]) !== JSON.stringify(previous[k])) changed[k] = current[k]
  }
  return setDoc(doc(db, 'config', 'textes'), changed, { merge: true })
})
const textesStatus = textesAutoSave.status

// Admins
const adminList = ref([])
const newAdminEmail = ref('')

// Photos (toutes dans Cloudinary / Firestore)
const dynamicPhotos = ref([])

// Édition du texte des photos (draft local avant sauvegarde)
// Photo drawer — on stocke l'ID pour rester réactif aux mises à jour Firestore
const drawerPhotoId = ref(null)
const drawerPhoto = computed(() =>
  drawerPhotoId.value ? mergedPhotos.value.find(p => p._key === drawerPhotoId.value) ?? null : null
)
const eraserOpen = ref(false)
const onEraserSave = async (blob) => {
  eraserOpen.value = false
  if (!drawerPhoto.value) return
  processingBgId.value = drawerPhoto.value._key
  try {
    const newUrl = await uploadToWorker(blob)
    const photo = drawerPhoto.value._raw
    const originalUrl = photo.originalUrl || photo.url
    await setDoc(doc(db, 'photos', photo.id), {
      ...photo,
      url: newUrl,
      originalUrl,
      removeBg: true,
    })
    // Ne supprimer l'ancienne URL que si elle n'est pas l'original qu'on vient de conserver
    if (photo.url !== originalUrl) {
      await deleteFromWorker(photo.url)
    }
  } catch (e) {
    alert('Erreur lors de l\'enregistrement : ' + e.message)
  }
  processingBgId.value = null
}

const drawerOpen = (photo) => { drawerPhotoId.value = photo._key; suggestError.value = '' }
const drawerClose = () => { drawerPhotoId.value = null; suggestError.value = '' }

const drawerIndex = computed(() => mergedPhotos.value.findIndex(p => p._key === drawerPhotoId.value))
const drawerPrev = () => {
  const list = mergedPhotos.value
  if (!list.length) return
  const idx = (drawerIndex.value - 1 + list.length) % list.length
  drawerPhotoId.value = list[idx]._key
  suggestError.value = ''
}
const drawerNext = () => {
  const list = mergedPhotos.value
  if (!list.length) return
  const idx = (drawerIndex.value + 1) % list.length
  drawerPhotoId.value = list[idx]._key
  suggestError.value = ''
}

const drawerDelete = async () => {
  if (!drawerPhoto.value) return
  await deleteDynamicPhoto(drawerPhoto.value._raw)
  drawerPhotoId.value = null
}

// Suggestions IA
const WORKER_URL = STORAGE_WORKER
const suggestLoading = ref(false)
const suggestError = ref('')
const suggestFor = async () => {
  if (!drawerPhoto.value) return
  suggestLoading.value = true
  suggestError.value = ''
  try {
    const res = await fetch(`${WORKER_URL}/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ imageUrl: drawerPhoto.value._src }),
    })
    if (!res.ok) throw new Error(await res.text())
    const { description, tags } = await res.json()
    const key = drawerPhoto.value._key
    if (description) altDraft.value[key] = description
    if (tags && Array.isArray(tags)) tagDraft.value[key] = tags.join(', ')
  } catch (e) {
    suggestError.value = 'Erreur : ' + e.message
  } finally {
    suggestLoading.value = false
  }
}

const altDraft = ref({})
const altSavedKey = ref('')

const onAltInput = (key, val) => {
  altDraft.value[key] = val
}

const onAltSave = (photo) => {
  const val = altDraft.value[photo._key]
  if (val === undefined) return
  delete altDraft.value[photo._key]
  saveDynamicPhotoAlt(photo._raw, val)
  altSavedKey.value = photo._key
  setTimeout(() => { altSavedKey.value = '' }, 2000)
}

// Tag editing support (admin)
const adminSearch = ref('')
const tagDraft = ref({})

const onTagInput = (key, val) => {
  tagDraft.value[key] = val
}

const onTagSave = async (photo) => {
  const raw = photo._raw
  const val = tagDraft.value[photo._key]
  if (val === undefined) return
  delete tagDraft.value[photo._key]
  // Normalize: split by comma into array, trim, remove empties
  const tags = val.split(',').map(s => s.trim()).filter(Boolean)
  await setDoc(doc(db, 'photos', raw.id), { ...raw, tags })
}

// Allègement des photos déjà en ligne : télécharge chaque photo (et son original), la réduit comme à l'envoi,
// renvoie la version allégée, met à jour la fiche puis supprime l'ancien fichier. Une photo déjà légère est
// laissée telle quelle. Les fichiers sont traités un par un (environ trois demandes au Worker par photo, une seule fois).
const allegement = ref({ enCours: false, message: '' })
async function allegerUnFichier(url) {
  if (!estPhotoStockee(url)) return null
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!res.ok) throw new Error(`lecture impossible (${res.status})`)
  const blob = await res.blob()
  const brut = new File([blob], url.split('/').pop(), { type: blob.type })
  const leger = await allegerImage(brut)
  if (leger === brut) return null
  return { nouvelle: await uploadToWorker(leger), gain: brut.size - leger.size }
}
async function allegerPhotosExistantes() {
  if (allegement.value.enCours) return
  if (!confirm('Alléger toutes les photos déjà en ligne ? Cela peut prendre quelques minutes ; gardez cette page ouverte.')) return
  allegement.value = { enCours: true, message: '' }
  const liste = [...dynamicPhotos.value]
  let faites = 0, allegees = 0, erreurs = 0, gain = 0
  for (const photo of liste) {
    try {
      const maj = {}
      const anciennes = []
      const u = await allegerUnFichier(photo.url)
      if (u) { maj.url = u.nouvelle; anciennes.push(photo.url); gain += u.gain }
      if (photo.originalUrl && photo.originalUrl !== photo.url) {
        const o = await allegerUnFichier(photo.originalUrl)
        if (o) { maj.originalUrl = o.nouvelle; anciennes.push(photo.originalUrl); gain += o.gain }
      }
      if (Object.keys(maj).length) {
        await updateDoc(doc(db, 'photos', photo.id), maj)
        // Ancien fichier supprimé seulement une fois la fiche à jour : rien n'est jamais perdu
        for (const a of anciennes) await deleteFromWorker(a)
        allegees++
      }
    } catch (e) {
      erreurs++
      console.warn('[alléger]', photo.id, e?.message || e)
    }
    faites++
    allegement.value.message = `${faites} / ${liste.length} photos vérifiées…`
  }
  allegement.value = {
    enCours: false,
    message: `Terminé : ${allegees} photo(s) allégée(s), ${Math.round(gain / 1024 / 1024)} Mo économisés` + (erreurs ? `, ${erreurs} erreur(s) (photos laissées telles quelles)` : '') + '.',
  }
}

const mergedPhotos = computed(() =>
  dynamicPhotos.value.map(p => ({
    _key: p.id,
    id: p.id,
    _raw: p,
    _src: p.url,
    _srcThumb: p.url,
    _displayAlt: p.alt,
    _active: p.active,
    _gallery: effectiveGallery(p),
  }))
)

const adminGalleryFilter = ref('all')
const galleryCounts = computed(() => ({
  boutique: mergedPhotos.value.filter(p => p._gallery === 'boutique').length,
  articles: mergedPhotos.value.filter(p => p._gallery === 'articles').length,
}))
// Photos détourées rangées dans Boutique : ce sont presque toujours des articles mal classés
const suspectBoutique = computed(() =>
  mergedPhotos.value.filter(p => p._gallery === 'boutique' && p._raw.removeBg === true)
)
const moveSuspectsToArticles = async () => {
  const list = suspectBoutique.value
  if (!list.length) return
  if (!confirm(`Déplacer ${list.length} photo(s) détourée(s) de Boutique vers Articles ?`)) return
  for (const p of list) await setDoc(doc(db, 'photos', p.id), { ...p._raw, gallery: 'articles' })
}

const mergedPhotosFiltered = computed(() => {
  const q = (adminSearch.value || '').trim().toLowerCase()
  const gf = adminGalleryFilter.value
  return mergedPhotos.value.filter(p => {
    if (gf !== 'all' && p._gallery !== gf) return false
    if (!q) return true
    if ((p._displayAlt || '').toLowerCase().includes(q)) return true
    const tags = p._raw.tags
    if (Array.isArray(tags)) return tags.some(t => (t||'').toLowerCase().includes(q))
    if (typeof tags === 'string') return tags.toLowerCase().includes(q)
    return false
  })
})

const photosWithBgRemoval = computed(() =>
  mergedPhotos.value.filter(photo => photo._raw.removeBg)
)

const photosWithDecor = computed(() =>
  mergedPhotos.value.filter(photo => !photo._raw.removeBg)
)

const photosWithBgRemovalFiltered = computed(() => {
  const q = (adminSearch.value || '').trim().toLowerCase()
  if (!q) return photosWithBgRemoval.value
  return photosWithBgRemoval.value.filter(p => {
    if ((p._displayAlt || '').toLowerCase().includes(q)) return true
    const tags = p._raw.tags
    if (Array.isArray(tags)) return tags.some(t => (t||'').toLowerCase().includes(q))
    if (typeof tags === 'string') return tags.toLowerCase().includes(q)
    return false
  })
})

const photosWithDecorFiltered = computed(() => {
  const q = (adminSearch.value || '').trim().toLowerCase()
  if (!q) return photosWithDecor.value
  return photosWithDecor.value.filter(p => {
    if ((p._displayAlt || '').toLowerCase().includes(q)) return true
    const tags = p._raw.tags
    if (Array.isArray(tags)) return tags.some(t => (t||'').toLowerCase().includes(q))
    if (typeof tags === 'string') return tags.toLowerCase().includes(q)
    return false
  })
})

// Upload images
const fileInput = ref(null)
const processingBgId = ref(null)
const isDragging = ref(false)
const upload = ref({ gallery: '', files: [], previews: [], alts: [], removeBg: [], uploading: false, done: false, error: '', progress: { pct: 0, label: '' } })

const MAX_FILE_SIZE_MB = 15

const handleFiles = (files) => {
  const images = files.filter(f => f.type.startsWith('image/'))
  const oversized = images.filter(f => f.size > MAX_FILE_SIZE_MB * 1024 * 1024)
  if (oversized.length) {
    upload.value.error = `${oversized.length} fichier(s) trop volumineux (> ${MAX_FILE_SIZE_MB} Mo) : ${oversized.map(f => f.name).join(', ')}`
    return
  }
  if (!images.length) return
  upload.value.files = images
  upload.value.previews = images.map(f => URL.createObjectURL(f))
  upload.value.alts = images.map(f => f.name.replace(/\.[^/.]+$/, '') || 'Photo')
  upload.value.removeBg = images.map(() => upload.value.gallery === 'articles')
  upload.value.done = false
  upload.value.error = ''
}

const onFileChange = (e) => handleFiles(Array.from(e.target.files))

const onDrop = (e) => {
  isDragging.value = false
  handleFiles(Array.from(e.dataTransfer.files))
}

// Quand on change de galerie avec des fichiers déjà sélectionnés, ajuster removeBg par défaut
watch(() => upload.value.gallery, (gallery) => {
  if (upload.value.files.length) {
    upload.value.removeBg = upload.value.removeBg.map(() => gallery === 'articles')
  }
})

  const uploadPhoto = async () => {
    const files = upload.value.files
    if (!files.length || !upload.value.gallery) return
    upload.value.uploading = true
    upload.value.error = ''
    upload.value.progress = { pct: 0, label: 'Préparation...' }

    const total = files.length
    let done = 0
    const errors = []

    const tick = () => {
      const pct = total > 0 ? Math.round((done / total) * 100) : 0
      upload.value.progress = { pct, label: `Envoi (${done}/${total})` }
    }

    const processOne = async (i) => {
      // Allégée dès le départ : le détourage travaille aussi sur une image plus petite (bien plus rapide)
      const file = await allegerImage(files[i])
      const alt = upload.value.alts[i] || files[i].name.replace(/\.[^/.]+$/, '') || 'Photo'
      let toUpload = file
      let originalUrl = null

      if (upload.value.removeBg[i]) {
        // Upload de l'original d'abord pour pouvoir restaurer plus tard
        originalUrl = await uploadToWorker(file)
        // queueBgRemoval sérialise les appels : la session ONNX n'est pas réentrante
        toUpload = await queueBgRemoval(file)
      }

      const url = await uploadToWorker(toUpload)
      await addDoc(collection(db, 'photos'), {
        url,
        originalUrl: originalUrl || null,
        gallery: upload.value.gallery,
        alt,
        active: true,
        removeBg: !!upload.value.removeBg[i],
        tags: [],
        createdAt: new Date().toISOString(),
      })
      done++
      tick()
    }

    try {
      let i = 0
      const workers = Array(3).fill().map(async () => {
        while (i < total) {
          const idx = i++
          try {
            await processOne(idx)
          } catch (e) {
            errors.push(`Photo ${idx + 1} : ${e?.message || 'erreur inconnue'}`)
            done++
            tick()
          }
        }
      })
      await Promise.all(workers)

      if (errors.length) {
        upload.value.error = errors.join(' | ')
      } else {
        upload.value.done = true
        setTimeout(() => { upload.value.done = false }, 4000)
      }
      upload.value.files = []
      upload.value.gallery = ''  // obliger à choisir la galerie à chaque envoi
      upload.value.previews = []
      upload.value.alts = []
      upload.value.removeBg = []
      if (fileInput.value) fileInput.value.value = ''
    } catch (e) {
      upload.value.error = `Erreur : ${e?.message || 'envoi échoué'}`
      console.error('upload error', e)
    }
    upload.value.uploading = false
   }

   const removePreview = (i) => {
    upload.value.files.splice(i, 1)
    upload.value.previews.splice(i, 1)
    upload.value.alts.splice(i, 1)
    upload.value.removeBg.splice(i, 1)
    upload.value.done = false
    if (!upload.value.files.length && fileInput.value) fileInput.value.value = ''
  }

   const cancelUpload = () => {
    upload.value.files = []
    upload.value.previews = []
    upload.value.alts = []
    upload.value.removeBg = []
    upload.value.done = false
    upload.value.error = ''
    if (fileInput.value) fileInput.value.value = ''
  }

   const toggleDynamicPhoto = async (photo) => {
  await setDoc(doc(db, 'photos', photo.id), { ...photo, active: !photo.active })
}

const toggleRemoveBg = async (photo) => {
  const newVal = !photo.removeBg
  processingBgId.value = photo.id
  try {
    if (newVal) {
      // Appliquer le détourage — on garde l'original en KV pour pouvoir restaurer
      const originalUrl = photo.originalUrl || photo.url
      const resp = await fetch(photo.url)
      const blob = await resp.blob()
      const processedBlob = await queueBgRemoval(blob)
      const newUrl = await uploadToWorker(processedBlob)
      await setDoc(doc(db, 'photos', photo.id), {
        ...photo,
        url: newUrl,
        originalUrl,
        removeBg: true,
      })
      // Ne supprimer que si l'URL courante n'est pas l'original conservé
      if (photo.url !== originalUrl) {
        await deleteFromWorker(photo.url)
      }
    } else {
      // Restaurer l'original si disponible, supprimer l'image détourée
      if (photo.originalUrl && photo.originalUrl !== photo.url) {
        await deleteFromWorker(photo.url)
        await setDoc(doc(db, 'photos', photo.id), {
          ...photo,
          url: photo.originalUrl,
          originalUrl: null,
          removeBg: false,
        })
      } else {
        await setDoc(doc(db, 'photos', photo.id), { ...photo, removeBg: false })
      }
    }
  } catch (e) {
    console.error('background removal error', e)
    alert(`Erreur : ${e?.message || 'détourage échoué'}`)
  }
  processingBgId.value = null
}

const deleteDynamicPhoto = async (photo) => {
  if (!confirm(`Supprimer "${photo.alt}" ?`)) return
  upload.value.done = false
  await deleteFromWorker(photo.url)
  await deleteDoc(doc(db, 'photos', photo.id))
}

const deleteAllDynamicPhotos = async () => {
  const n = dynamicPhotos.value.length
  const typed = prompt(`⚠️ Cela supprime définitivement les ${n} photos du site, sans retour possible.\n\nPour confirmer, tapez SUPPRIMER :`)
  if ((typed || '').trim().toUpperCase() !== 'SUPPRIMER') return
  const snap = await getDocs(collection(db, 'photos'))
  const deletions = snap.docs.map(async d => {
    const data = d.data()
    await deleteFromWorker(data.url).catch(() => {})
    await deleteDoc(doc(db, 'photos', d.id))
  })
  await Promise.all(deletions)
}

const deleteStaticPhoto = async (photoId) => {
  if (!confirm('Supprimer cette photo statique ? Elle pourra être restaurée plus tard.')) return
  if (!galleriesState.value._deleted) galleriesState.value._deleted = {}
  galleriesState.value._deleted[photoId] = true
  await setDoc(doc(db, 'config', 'galleries'), galleriesState.value)
}

const restoreStaticPhoto = async (photoId) => {
  if (!galleriesState.value._deleted) return
  delete galleriesState.value._deleted[photoId]
  await setDoc(doc(db, 'config', 'galleries'), galleriesState.value)
}

const loadDynamicPhotos = () => {
  onSnapshot(
    query(collection(db, 'photos'), orderBy('createdAt')),
    snap => { dynamicPhotos.value = snap.docs.map(d => ({ id: d.id, ...d.data() })) },
    err => { console.warn('Firestore photos error:', err) }
  )
}

const saveDynamicPhotoAlt = async (photo, alt) => {
  await setDoc(doc(db, 'photos', photo.id), { ...photo, alt })
}

const changePhotoGallery = async (photo, gallery) => {
  await setDoc(doc(db, 'photos', photo.id), { ...photo, gallery })
}

// Auth
onAuthStateChanged(auth, async (u) => {
  user.value = u
  if (u) {
    await checkAdmin(u.email)
    if (isAdmin.value) loadData()
  }
})

const checkAdmin = async (email) => {
  const e = (email || '').toLowerCase()
  if (ADMIN_EMAILS.map(x => x.toLowerCase()).includes(e)) { isAdmin.value = true; return }
  try {
    // Nouveau format : document admins/<email>
    if ((await getDoc(doc(db, 'admins', e))).exists()) { isAdmin.value = true; return }
  } catch { /* règles qui refusent la lecture : on tente l'ancien format */ }
  try {
    const snap = await getDocs(collection(db, 'admins'))
    isAdmin.value = snap.docs.some(d => (d.data().email || '').toLowerCase() === e)
  } catch {
    isAdmin.value = false
  }
}

// Au chargement, récupère le résultat si on revient d'une redirection
const onKeydown = (e) => {
  if (!drawerPhoto.value) return
  if (e.key === 'Escape') drawerClose()
  if (e.key === 'ArrowLeft') drawerPrev()
  if (e.key === 'ArrowRight') drawerNext()
}
onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  // Finalise une éventuelle connexion par redirection (fallback popup).
  getRedirectResult(auth).catch((e) => {
    if (e?.code && e.code !== 'auth/no-current-user') {
      error.value = authErrorMessage(e)
    }
  })
})
onUnmounted(() => { document.removeEventListener('keydown', onKeydown) })

function authErrorMessage(e) {
  const code = e?.code || ''
  if (code === 'auth/popup-blocked') {
    return 'Popup bloquée par votre navigateur. Autorisez les popups pour ce site dans les réglages.'
  }
  if (code === 'auth/unauthorized-domain') {
    return `Cette adresse (${window.location.hostname}) n'est pas encore autorisée pour la connexion Google. Ouvrez l'admin depuis https://bras-ouverts.pages.dev/boutik/admin, ou ajoutez ce domaine dans Firebase (Authentication → Paramètres → Domaines autorisés).`
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Connexion annulée.'
  }
  return `Erreur de connexion${e?.message ? ' : ' + e.message : ''}. Réessayez.`
}

// Erreurs où la popup n'a pas pu communiquer/s'ouvrir : on bascule sur la
// redirection plein écran, qui ne dépend pas de window.opener (immunisée
// aux politiques COOP/COEP et aux bloqueurs de popups).
const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/cancelled-popup-request',
  'auth/popup-closed-by-user',
  'auth/web-storage-unsupported',
  'auth/operation-not-supported-in-this-environment',
])

const signInWithFallback = async () => {
  try {
    await signInWithPopup(auth, googleProvider)
  } catch (e) {
    if (POPUP_FALLBACK_CODES.has(e?.code)) {
      // Redirige la page entière vers Google ; au retour, getRedirectResult
      // (appelé dans onMounted) finalise la connexion.
      await signInWithRedirect(auth, googleProvider)
      return
    }
    throw e
  }
}

const login = async () => {
  loading.value = true
  error.value = ''
  try {
    await signInWithFallback()
  } catch (e) {
    error.value = authErrorMessage(e)
  }
  loading.value = false
}

const logout = () => signOut(auth)

// « Demander l'accès » : la demande part par le site Bras Ouverts (/api/demande-acces), qui vérifie
// l'identité Google et prévient l'Association par e-mail. Personne n'est ajouté automatiquement.
const demande = ref({ enCours: false, envoyee: false, message: '' })
const URL_DEMANDE = HORS_SITE
  ? 'https://bras-ouverts.pages.dev/api/demande-acces'
  : '/api/demande-acces'
const demanderAcces = async () => {
  demande.value = { enCours: true, envoyee: false, message: '' }
  try {
    const jeton = await auth.currentUser.getIdToken()
    const res = await fetch(URL_DEMANDE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ espace: 'boutik', jeton }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.ok) throw new Error(data.error || '')
    demande.value = { enCours: false, envoyee: true, message: "Demande envoyée à l'Association. Vous aurez accès dès qu'un admin vous aura ajouté : reconnectez-vous alors." }
  } catch (e) {
    demande.value = { enCours: false, envoyee: false, message: e?.message || "La demande n'a pas pu partir. Réessayez plus tard, ou contactez l'Association." }
  }
}

// Lien reçu par e-mail (…/admin?ajouter=adresse) : ouvre l'onglet Admins avec l'adresse préremplie.
const aAjouter = new URLSearchParams(window.location.search).get('ajouter') || ''
watch(isAdmin, (oui) => {
  if (oui && aAjouter) { tab.value = 'admins'; newAdminEmail.value = aAjouter.trim().toLowerCase() }
}, { immediate: true })

const switchAccount = async () => {
  await signOut(auth)
  loading.value = true
  error.value = ''
  try {
    await signInWithFallback()
  } catch (e) {
    error.value = authErrorMessage(e)
  }
  loading.value = false
}

// Fermetures
const loadClosures = () => {
  onSnapshot(query(collection(db, 'fermetures'), orderBy('date')), snap => {
    closures.value = snap.docs.map(d => ({ id: d.id, ...d.data() }))
  })
}

// Ouvertures exceptionnelles (ajout / modification depuis AdminCalendar.vue)
const extras = ref([])
const closuresUpcoming = computed(() => closures.value.filter(c => c.date >= isoDate(new Date())))
const extrasUpcoming = computed(() => extras.value.filter(e => e.date >= isoDate(new Date())))
const loadExtras = () => {
  onSnapshot(query(collection(db, 'ouvertures_exceptionnelles'), orderBy('date')), snap => {
    extras.value = snap.docs.map(d => ({ id: d.id, ...d.data() }))
  })
}
const deleteExtra = async (id) => {
  await deleteDoc(doc(db, 'ouvertures_exceptionnelles', id))
}

const deleteClosure = async (id) => {
  await deleteDoc(doc(db, 'fermetures', id))
}

// Édition inline du motif de fermeture
const editingClosure = ref(null)
const editingClosureLabel = ref('')
const startEditClosure = (c) => {
  editingClosure.value = c.id
  editingClosureLabel.value = c.label || 'Fermeture exceptionnelle'
}
const saveClosureLabel = async (c) => {
  await setDoc(doc(db, 'fermetures', c.id), { date: c.date, label: editingClosureLabel.value })
  editingClosure.value = null
}

const formatDate = (iso) => {
  const [y, m, d] = iso.split('-')
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

// Aperçu calendrier : même calcul que le site (openingDates.js)
const calPreview = computed(() =>
  buildOpeningDates({ regles: horairesRegles.value, extras: extras.value }).slice(0, 8).map(item => ({
    ...item,
    day: item.date.toLocaleDateString('fr-FR', { weekday: 'long' }),
    label: item.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  }))
)

// Actualités
const loadActu = () => {
  onSnapshot(doc(db, 'config', 'actualite'), snap => {
    if (actuAutoSave.isDirty()) return
    if (snap.exists()) Object.assign(actu.value, snap.data())
    actuAutoSave.markSaved()
  })
}

// Actualités : enregistrement automatique
const actuAutoSave = useAutoSave(() => actu.value, (data) => setDoc(doc(db, 'config', 'actualite'), data))
const actuStatus = actuAutoSave.status

// Textes — remplacé par loadTextes défini dans la section blocs ci-dessus


// Sauvegarde : export JSON de toutes les collections du site
const backupBusy = ref(false)
const backupError = ref('')
const BACKUP_COLLECTIONS = ['config', 'fermetures', 'ouvertures_exceptionnelles', 'photos', 'admins']
const downloadBackup = async () => {
  backupBusy.value = true
  backupError.value = ''
  try {
    const data = { site: 'petite-boutik-solidaire', exportedAt: new Date().toISOString(), collections: {} }
    for (const name of BACKUP_COLLECTIONS) {
      const snap = await getDocs(collection(db, name))
      data.collections[name] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]))
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `sauvegarde-petite-boutik-${isoDate(new Date())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  } catch (e) {
    console.error(e)
    backupError.value = 'La sauvegarde a échoué : ' + e.message
  } finally {
    backupBusy.value = false
  }
}

// Admins
const loadAdmins = () => {
  onSnapshot(collection(db, 'admins'), snap => {
    adminList.value = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    migrateAdmins()
  })
}

// Chaque admin = un document dont l'identifiant est son adresse (en minuscules) :
// les règles Firestore et le Worker vérifient l'accès avec exists(admins/<email>).
const addAdmin = async () => {
  const email = (newAdminEmail.value || '').trim().toLowerCase()
  if (!email || !email.includes('@')) return
  await setDoc(doc(db, 'admins', email), { email })
  newAdminEmail.value = ''
}

// Anciennes fiches admin (identifiant aléatoire) : recopiées sous l'adresse, puis retirées
const migrateAdmins = async () => {
  for (const a of adminList.value) {
    const email = (a.email || '').trim().toLowerCase()
    if (!email || a.id === email) continue
    try {
      await setDoc(doc(db, 'admins', email), { email })
      await deleteDoc(doc(db, 'admins', a.id))
    } catch (e) { console.warn('Migration admin impossible', e) }
  }
}

const deleteAdmin = async (id) => {
  await deleteDoc(doc(db, 'admins', id))
}

// -- PALETTE COULEURS SUGGÉRÉES ------------------------------------------
const COLOR_PALETTE = [
  '#1BA9A8', // teal
  '#E95E5E', // coral
  '#F5E6D3', // beige
  '#8B6F47', // marron
  '#FFFFFF', // blanc
  '#333333', // gris foncé
  '#FF6B6B', // corail vif
  '#4ECDC4', // turquoise
  '#FFE66D', // jaune doux
  '#2C3E50', // bleu nuit
]

const applyColor = (fieldId, color) => {
  textesValues.value[fieldId] = color
  onFieldEdited(fieldId)
}
 const applyRegleColor = (regle, color) => {
   regle.color = color
 }

const DEFAULT_REGLES = [
  { jour: 3, semaines: [1, 3], label: 'mercredi', texte_jours: 'Les 1ers et 3èmes mercredis du mois', color: '#1BA9A8', emoji: '📅' },
  { jour: 6, semaines: [1, 3], label: 'samedi',   texte_jours: 'Les 1ers et 3èmes samedis du mois',  color: '#E95E5E', emoji: '📅' },
]
const horairesRegles   = ref(JSON.parse(JSON.stringify(DEFAULT_REGLES)))
const horairesPlageTxt = ref('10h00 – 17h30 sans interruption')
  const horairesBenevoles = ref('')
const horairesTitreCalendrier = ref("Calendrier d'ouverture")
const horairesTitreSection    = ref("Horaires d'ouverture")
const horairesSaved    = ref(false)

const JOURS_OPTIONS = [
  { num: 1, label: 'Lundi' },
  { num: 2, label: 'Mardi' },
  { num: 3, label: 'Mercredi' },
  { num: 4, label: 'Jeudi' },
  { num: 5, label: 'Vendredi' },
  { num: 6, label: 'Samedi' },
  { num: 0, label: 'Dimanche' },
]
const SEMAINES_OPTIONS = [
  { num: 1, label: '1ère' },
  { num: 2, label: '2ème' },
  { num: 3, label: '3ème' },
  { num: 4, label: '4ème' },
  { num: 5, label: '5ème' },
]

const loadHoraires = () => {
  onSnapshot(doc(db, 'config', 'horaires'), snap => {
    if (!snap.exists()) return
    // Saisie en cours non enregistrée : ne pas l'écraser
    if (horairesLastSaved !== null && horairesJson() !== horairesLastSaved) return
    const d = snap.data()
    if (d.regles && d.regles.length) horairesRegles.value = d.regles
    if (d.plage)      horairesPlageTxt.value = d.plage
    if (d.benevoles)  horairesBenevoles.value = d.benevoles
    if (d.titre_calendrier) horairesTitreCalendrier.value = d.titre_calendrier
    if (d.horaires_titre)   horairesTitreSection.value   = d.horaires_titre
    horairesLastSaved = horairesJson()
  }, () => {})
}

const addRegle = () => {
  horairesRegles.value.push({ jour: 3, semaines: [1, 3], label: 'mercredi', texte_jours: '1ers et 3èmes mercredis' })
}

const removeRegle = (i) => {
  horairesRegles.value.splice(i, 1)
}

const toggleSemaine = (regle, n) => {
  const idx = regle.semaines.indexOf(n)
  if (idx === -1) regle.semaines.push(n)
  else regle.semaines.splice(idx, 1)
  regle.semaines.sort((a, b) => a - b)
}

const updateRegleJour = (regle, jourNum) => {
  regle.jour = parseInt(jourNum)
  const found = JOURS_OPTIONS.find(j => j.num === regle.jour)
  if (found) regle.label = found.label.toLowerCase()
  // Couleur par défaut selon le jour
  const colorMap = { 3: '#1BA9A8', 6: '#E95E5E' }
  regle.color = colorMap[regle.jour] || '#1BA9A8'
}

const horairesPayload = () => ({
  regles: horairesRegles.value,
  plage: horairesPlageTxt.value,
  benevoles: horairesBenevoles.value,
  titre_calendrier: horairesTitreCalendrier.value,
  horaires_titre: horairesTitreSection.value,
})
const horairesJson = () => JSON.stringify(horairesPayload())
let horairesLastSaved = null   // null tant que les horaires ne sont pas chargés
let horairesTimer = null
const horairesStatus = ref('')  // '', 'pending', 'saving', 'saved', 'error'

const saveHoraires = async () => {
  clearTimeout(horairesTimer)
  const json = horairesJson()
  horairesStatus.value = 'saving'
  try {
    await setDoc(doc(db, 'config', 'horaires'), JSON.parse(json))
    horairesLastSaved = json
    horairesStatus.value = 'saved'
    horairesSaved.value = true
    setTimeout(() => { horairesSaved.value = false; if (horairesStatus.value === 'saved') horairesStatus.value = '' }, 2500)
  } catch (e) {
    console.error(e)
    horairesStatus.value = 'error'
  }
}

// Enregistrement automatique : chaque modification des horaires est envoyée au site
// 1 seconde après la dernière frappe, sans bouton à cliquer.
watch(
  [horairesRegles, horairesPlageTxt, horairesBenevoles, horairesTitreCalendrier, horairesTitreSection],
  () => {
    if (horairesLastSaved === null || horairesJson() === horairesLastSaved) return
    horairesStatus.value = 'pending'
    clearTimeout(horairesTimer)
    horairesTimer = setTimeout(saveHoraires, 1000)
  },
  { deep: true }
)

const loadData = () => {
  loadClosures()
  loadExtras()
  loadActu()
  loadTextes()
  loadAdmins()
  loadDynamicPhotos()
  loadBlocs()
  loadHoraires()
}
</script>

<style scoped>
.admin-wrapper {
  min-height: 100vh;
  background: #f5f5f5;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
}

/* LOGIN */
.login-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1BA9A8 0%, #F5E6D3 100%);
}

.login-card {
  background: white;
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  width: 320px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.15);
}

.login-logo { font-size: 3em; margin-bottom: 10px; }
.login-card h1 { color: #1BA9A8; margin-bottom: 6px; font-size: 1.4em; }
.login-card p { color: #666; margin-bottom: 24px; font-size: 0.9em; }

.btn-google { 
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border: 2px solid #ddd;
  border-radius: 8px;
  background: white;
  color: #333;
  cursor: pointer;
  font-size: 0.95em;
  font-weight: 600;
  transition: all 0.2s;
}
.btn-denied-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 10px;
  padding: 12px;
  border: 2px solid #E95E5E;
  border-radius: 8px;
  background: white;
  color: #E95E5E;
  cursor: pointer;
  font-size: 0.95em;
  font-weight: 600;
  transition: all 0.2s;
}
.btn-denied-logout:hover { background: #fff0f0; }
.btn-demande { width: 100%; margin: 6px 0 12px; padding: 12px; border: 0; border-radius: 999px; background: #0f6e67; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.btn-demande:disabled { opacity: 0.7; cursor: progress; }
.demande-msg { margin: 0 0 12px; font-size: 0.92rem; color: #a94631; }
.demande-msg.ok { color: #0f6e67; font-weight: 700; }
.btn-google:hover { border-color: #1BA9A8; background: #f0fafa; }
.btn-google img { width: 20px; height: 20px; }
/* Mentions editor styles */

/* recognition admin */
.recognition-admin-item { border:1px solid #eee; padding:10px; border-radius:8px; margin-bottom:10px }
.recognition-row { display:flex; gap:8px }
.recognition-preview img { display:block }

.login-error { color: #E95E5E; margin-top: 12px; font-size: 0.85em; }

/* LAYOUT */
.admin-layout { display: flex; flex-direction: column; min-height: 100vh; }

.admin-header {
  background: #1BA9A8;
  color: white;
  padding: 14px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.admin-header h1 { font-size: 1.1em; margin: 0; color: white; }

.admin-user {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.9em;
}
.user-avatar { width: 32px; height: 32px; border-radius: 50%; }
.user-avatar-initials {
  background: rgba(255,255,255,0.25);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85em;
  font-weight: 700;
  flex-shrink: 0;
}

.btn-logout {
  background: rgba(255,255,255,0.2);
  border: 1px solid rgba(255,255,255,0.4);
  color: white;
  padding: 6px 14px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 0.85em;
  transition: background 0.2s;
}
.btn-logout:hover { background: rgba(255,255,255,0.35); }
.btn-switch-account {
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.3);
  color: white;
  padding: 6px 12px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 0.82em;
  transition: background 0.2s;
  white-space: nowrap;
}
.btn-switch-account:hover { background: rgba(255,255,255,0.25); }

.admin-nav {
  background: white;
  border-bottom: 2px solid #eee;
  display: flex;
  gap: 0;
  overflow-x: auto;
}
.admin-nav button {
  padding: 14px 20px;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 0.9em;
  color: #666;
  border-bottom: 3px solid transparent;
  white-space: nowrap;
  transition: all 0.2s;
}
.admin-nav button.active { color: #1BA9A8; border-bottom-color: #1BA9A8; font-weight: 600; }
.admin-nav button:hover { background: #f5f5f5; }

.admin-main {
  max-width: 1100px; /* les champs prennent toute la largeur disponible */
  margin: 0 auto;
  padding: 30px 20px;
  width: 100%;
}

.admin-main h2 { color: #1BA9A8; margin-bottom: 6px; }
.section-desc { color: #888; font-size: 0.88em; margin-bottom: 20px; }

/* FORMULAIRES */
.autosave-msg { font-size: 0.9em; color: #777; }
.autosave-msg.saved { color: var(--primary-teal); font-weight: 700; }
.autosave-msg.error { color: var(--primary-coral); }
.dates-details { margin-top: 24px; }
.dates-details summary { cursor: pointer; font-weight: 700; color: var(--primary-teal); padding: 8px 0; }
.dates-details h3 { margin: 16px 0 8px; font-size: 1em; }
.form-row { display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; }
.form-block { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
.form-block label { font-weight: 600; font-size: 0.9em; color: #444; }

.input-date, .input-text, .input-textarea, .input-select {
  /* Compact, consistent inputs across the admin panel (match thumbnail editors) */
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.82em;
  line-height: 1.2;
  font-family: inherit;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.input-search { padding:6px 8px; border:1px solid #ddd; border-radius:6px; font-size:0.82em; line-height:1.2 }
.search-field { position:relative; display:inline-flex; align-items:center }
.search-field .input-search { padding-right: 34px }
.search-clear { position:absolute; right:8px; background:transparent; border:none; font-size:14px; cursor:pointer; color:#888 }
.input-search::-webkit-search-cancel-button,
.input-search::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}
.input-search::-ms-clear,
.input-search::-ms-reveal { display:none; width:0; height:0 }
.thumb-tags { margin-top:6px }
.thumb-tag-input {
  /* More compact than .input-text so content fits in small thumbnail editors */
  width: 100%;
  box-sizing: border-box;
  font-size: 0.82em;
  line-height: 1.2;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 6px;
}
.thumb-tag-input:focus { border-color: #1BA9A8; outline: none }
.input-date:focus, .input-text:focus, .input-textarea:focus, .input-select:focus {
  outline: none;
  border-color: #1BA9A8;
}
.input-text { flex: 1; min-width: 180px; }
.input-text.full { width: 100%; }
.input-textarea { resize: vertical; }
.input-textarea.full { width: 100%; }

.checkbox-label { display: flex; align-items: center; gap: 8px; font-weight: normal !important; cursor: pointer; }

.btn-add {
  background: #1BA9A8;
  color: white;
  border: none;
  padding: 9px 18px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9em;
  transition: background 0.2s;
}
.btn-add:hover { background: #158886; }
.btn-add:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-save {
  background: #1BA9A8;
  color: white;
  border: none;
  padding: 10px 24px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.95em;
  align-self: flex-start;
  transition: background 0.2s;
}
.btn-save:hover { background: #158886; }

.upload-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.btn-cancel {
  background: #e74c3c;
  color: white;
  border: none;
  padding: 10px 18px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9em;
  transition: background 0.2s;
}
.btn-cancel:hover { background: #c0392b; }
.btn-cancel:disabled { opacity: 0.5; cursor: not-allowed; }

.upload-progress-bar {
  width: 100%;
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
  margin-top: 8px;
}
.upload-progress-fill {
  height: 100%;
  background: #1BA9A8;
  border-radius: 4px;
  transition: width 0.3s ease;
}
.upload-progress-label {
  font-size: 0.85em;
  color: #666;
  margin-top: 4px;
  display: block;
}

.saved-msg { color: #4CAF50; font-size: 0.9em; align-self: center; }

/* LISTE */
.list { display: flex; flex-direction: column; gap: 8px; }
.list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  background: white;
  border: 2px solid #eee;
  border-radius: 10px;
  padding: 12px 16px;
}
.item-date { font-weight: 700; color: #1BA9A8; font-size: 0.9em; white-space: nowrap; }
.item-label { flex: 1; color: #444; font-size: 0.9em; cursor: pointer; }
.item-label:hover { color: #1BA9A8; }
.item-label-edit { flex: 1; display: flex; align-items: center; gap: 6px; }

.btn-delete {
  background: none;
  border: none;
  color: #E95E5E;
  cursor: pointer;
  font-size: 1.1em;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background 0.2s;
}
.btn-delete:hover { background: #fff0f0; }
.btn-delete:disabled { opacity: 0.3; cursor: not-allowed; }

.empty { color: #aaa; font-style: italic; font-size: 0.9em; }

/* Valeurs actuelles */
.current-value {
  background: #f8f8f8;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 8px 12px;
  margin-bottom: 4px;
}
.current-value-label {
  display: block;
  font-size: 0.75em;
  color: #999;
  margin-bottom: 3px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.current-value-text {
  font-size: 0.88em;
  color: #555;
  line-height: 1.5;
}
.field-hint {
  font-size: 0.78em;
  color: #bbb;
  font-style: italic;
}

/* GALERIES */
.gallery-section {
  margin-bottom: 36px;
  background: white;
  border: 2px solid #eee;
  border-radius: 12px;
  padding: 20px;
}
.gallery-section h3 {
  color: #1BA9A8;
  margin-bottom: 4px;
  font-size: 1em;
}
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.gallery-thumb {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid #eee;
  transition: border-color 0.2s, opacity 0.2s;
  cursor: pointer;
}
.gallery-thumb img {
  width: 100%;
  height: 110px;
  object-fit: cover;
  display: block;
}
.gallery-thumb.inactive {
  opacity: 0.4;
  border-color: #ddd;
}
.thumb-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 110px;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s;
  pointer-events: none;
}
.gallery-thumb:hover .thumb-overlay {
  opacity: 1;
  pointer-events: auto;
}
.gallery-thumb.inactive .thumb-overlay {
  opacity: 1;
  background: rgba(0,0,0,0.25);
  pointer-events: auto;
}
.toggle-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  color: white;
  font-size: 0.78em;
  font-weight: 700;
}
.toggle-label input[type="checkbox"] {
  width: 18px;
  height: 18px;
  accent-color: #1BA9A8;
}
.thumb-name {
  font-size: 0.72em;
  color: #666;
  text-align: center;
  padding: 4px 4px 6px;
  margin: 0;
  background: #fafafa;
  border-top: 1px solid #eee;
  line-height: 1.3;
}
.thumb-edit-alt {
  padding: 4px;
  background: #fafafa;
  border-top: 1px solid #eee;
}
.thumb-alt-input {
  /* More compact than .input-text so content fits in small thumbnail editors */
  width: 100%;
  box-sizing: border-box;
  font-size: 0.82em;
  line-height: 1.2;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 6px;
}
.thumb-alt-input:focus { border-color: #1BA9A8; outline: none }

/* UPLOAD */
.upload-block {
  background: #f0fafa;
  border: 2px solid #1BA9A8;
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 28px;
}
.upload-block h3 {
  color: #1BA9A8;
  margin-bottom: 10px;
  font-size: 1em;
}
.gallery-type-select {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.radio-label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 2px solid #ccc;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9em;
  transition: all 0.15s;
}
.radio-label.active {
  border-color: #1BA9A8;
  background: #e8f5f5;
}
.radio-label input { display: none }
.upload-tip {
  background: #fffbe6;
  border: 1px solid #f0d060;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 0.85em;
  color: #6b5a00;
  line-height: 1.5;
}
.upload-tip a {
  color: #1BA9A8;
  font-weight: 700;
}
.input-file {
  font-size: 0.88em;
  color: #444;
}

.input-file-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  overflow: hidden;
}

.drop-zone {
  position: relative;
  border: 2px dashed #ccc;
  border-radius: 10px;
  padding: 28px 16px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
  background: #fafafa;
}
.drop-zone:hover { border-color: var(--primary-teal); background: #f0fafa; }
.drop-zone.drag-over { border-color: var(--primary-teal); background: #e6f5f5; }

.drop-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 0.9em;
  color: #555;
}

.drop-icon { font-size: 2em; }

.thumb-gallery-select {
  font-size: 0.78em;
  padding: 3px 6px;
  border: 1px solid rgba(255,255,255,0.5);
  border-radius: 6px;
  background: rgba(255,255,255,0.9);
  color: #333;
  cursor: pointer;
}
 .upload-preview {
   display: flex;
   gap: 8px;
   flex-wrap: wrap;
   margin-bottom: 8px;
 }
 .upload-preview img {
   width: 120px;
   height: 120px;
   border-radius: 10px;
   overflow: hidden;
   border: 2px solid #1BA9A8;
    object-fit: cover;
  }
 .error-msg {
  color: #E95E5E;
  font-size: 0.88em;
}
.thumb-delete {
  background: rgba(233,94,94,0.85);
  border: none;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 6px;
  transition: background 0.2s;
}
.thumb-delete:hover { background: #c03030; }
.thumb-bg-toggle {
  background: rgba(255,255,255,0.2);
  border: 2px solid rgba(255,255,255,0.3);
  border-radius: 6px;
  color: white;
  font-size: 16px;
  cursor: pointer;
  padding: 2px 6px;
  margin-top: 4px;
  transition: all 0.2s;
}
.thumb-bg-toggle.active {
  background: rgba(27,169,168,0.7);
  border-color: #1BA9A8;
}
.thumb-bg-toggle:hover { background: rgba(255,255,255,0.35); }
.thumb-restore {
  background: rgba(27,169,168,0.85);
  border: none;
  border-radius: 50%;
  width: 36px;
  height: 36px;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
  color: white;
}
.thumb-restore:hover { background: #158886; }
.dynamic-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 4px;
  grid-column: 1 / -1;
}
.dynamic-count {
  font-size: 0.82em;
  color: #888;
  font-weight: 600;
}
.btn-delete-all {
  background: none;
  border: 2px solid #E95E5E;
  color: #E95E5E;
  padding: 4px 14px;
  border-radius: 16px;
  cursor: pointer;
  font-size: 0.82em;
  font-weight: 600;
  transition: all 0.2s;
}
.btn-delete-all:hover { background: #E95E5E; color: white; }
.btn-delete-all:disabled { opacity: 0.4; cursor: not-allowed; }

.danger-zone {
  margin-top: 32px;
  padding: 20px;
  border: 2px dashed #e74c3c;
  border-radius: 12px;
  background: #fff5f5;
}
.danger-zone h3 {
  margin: 0 0 6px;
  color: #c0392b;
}
.danger-zone .btn-delete-all {
  margin-top: 10px;
  padding: 8px 20px;
  font-size: 0.95em;
}
.gallery-header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}
.btn-migrate {
  background: none;
  border: 2px solid #1BA9A8;
  color: #1BA9A8;
  padding: 4px 14px;
  border-radius: 16px;
  cursor: pointer;
  font-size: 0.82em;
  font-weight: 600;
  transition: all 0.2s;
}
.btn-migrate:hover { background: #1BA9A8; color: white; }
.btn-migrate:disabled { opacity: 0.4; cursor: not-allowed; }
.gallery-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 4px;
}
.gallery-section-header h3 {
  margin-bottom: 0 !important;
}
.thumb-edit-alt {
  position: relative;
}
.alt-saved {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  color: #4CAF50;
  font-size: 0.85em;
  font-weight: 700;
  pointer-events: none;
}
.photo-count {
  font-weight: 400;
  font-size: 0.75em;
  color: #888;
}
.badge-static {
  background: #1BA9A8 !important;
}
.badge-cloud {
  background: #E95E5E !important;
}
.deleted-section {
  margin-top: 28px;
  padding: 16px;
  background: #fff8f0;
  border: 2px dashed #e0a060;
  border-radius: 10px;
}
.deleted-section h4 {
  color: #a06830;
  margin: 0 0 4px 0;
  font-size: 0.95em;
}
.thumb-deleted-label {
  display: block;
  font-size: 0.75em;
  color: #999;
  text-align: center;
  padding: 4px;
}
 .upload-previews {
   display: flex;
   flex-direction: column;
   gap: 10px;
   margin-bottom: 10px;
   max-height: 400px;
   overflow-y: auto;
   padding: 10px;
   border: 1px solid #eee;
   border-radius: 8px;
 }
 .upload-preview-item {
   display: flex;
   align-items: center;
   gap: 10px;
   width: 100%;
 }
  .upload-preview-img-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .upload-preview-img-wrap img {
    width: 80px;
    height: 80px;
    object-fit: cover;
    border-radius: 8px;
    border: 2px solid #1BA9A8;
    display: block;
  }
  .upload-preview-remove {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: none;
    background: #e74c3c;
    color: white;
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    transition: background 0.15s;
  }
  .upload-preview-remove:hover { background: #c0392b; }
  .upload-alt-input {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    padding: 6px 8px;
    border: 1px solid #ddd;
    border-radius: 6px;
    font-size: 0.82em;
    line-height: 1.2;
  }
  .upload-preview-controls {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    min-width: 0;
  }
  .upload-bg-toggle {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.82em;
    color: #666;
    cursor: pointer;
    user-select: none;
  }
  .upload-bg-toggle input {
    margin: 0;
  }

  .bg-model-info {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
    font-size: 0.85em;
    color: #555;
    flex-wrap: wrap;
  }
  .bg-model-label { font-weight: 600; white-space: nowrap; }
  .bg-model-fixed {
    padding: 8px 12px;
    border-radius: 8px;
    background: #f5fbfb;
    border: 1px solid #d5efef;
    color: #1b5d5d;
    font-weight: 600;
  }
  .bg-model-loading { color: #1BA9A8; font-style: italic; }
  .bg-model-desc { color: #888; font-size: 0.85em; }

.thumb-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  color: white;
  border-radius: 6px;
  font-size: 0.75em;
  padding: 2px 6px;
  font-weight: 700;
  line-height: 1.3;
  pointer-events: none;
}

/* Aperçu calendrier */
.preview-block {
  margin-top: 28px;
  background: #f8f9fa;
  border: 2px solid #e0e0e0;
  border-radius: 12px;
  padding: 18px;
}
.preview-block h3 {
  font-size: 0.9em;
  color: #888;
  margin-bottom: 14px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.preview-calendar {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}
.preview-date {
  background: white;
  border-radius: 8px;
  padding: 10px 12px;
  border-left: 4px solid #ccc;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: transform 0.1s, box-shadow 0.1s;
}
.preview-clickable {
  cursor: pointer;
}
.preview-clickable:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(27,169,168,0.18);
}
.preview-date.closed {
  cursor: pointer;
}
.preview-date.closed:hover {
  opacity: 0.75;
}
.preview-add-tag {
  font-size: 0.7em;
  color: #1BA9A8;
  font-style: italic;
  margin-top: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}
.preview-clickable:hover .preview-add-tag {
  opacity: 1;
}
.preview-date.mercredi { border-left-color: #1BA9A8; }
.preview-date.samedi { border-left-color: #E95E5E; }
.preview-date.closed {
  opacity: 0.5;
  background: #fff5f5;
  border-left-color: #ccc !important;
}
.preview-day {
  font-size: 0.75em;
  font-weight: 700;
  text-transform: capitalize;
  color: #555;
}
.preview-date.mercredi .preview-day { color: #1BA9A8; }
.preview-date.samedi .preview-day { color: #E95E5E; }
.preview-date.closed .preview-day { text-decoration: line-through; color: #aaa; }
.preview-label {
  font-size: 0.82em;
  color: #333;
}
.preview-date.closed .preview-label { text-decoration: line-through; color: #aaa; }
.preview-closed-tag {
  font-size: 0.72em;
  color: #E95E5E;
  font-style: italic;
}

/* HEADER ADMIN */
.admin-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.btn-preview-site {
  background: rgba(255,255,255,0.18);
  border: 1px solid rgba(255,255,255,0.5);
  color: white;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 0.85em;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.2s;
  white-space: nowrap;
}
.btn-preview-site:hover { background: rgba(255,255,255,0.32); text-decoration: none; }
.btn-preview-toggle {
  background: rgba(255,255,255,0.18);
  border: 1px solid rgba(255,255,255,0.5);
  color: white;
  padding: 6px 14px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 0.85em;
  font-weight: 600;
  white-space: nowrap;
  transition: background 0.2s;
}
.btn-preview-toggle:hover { background: rgba(255,255,255,0.32); }

/* PREVIEW IFRAME */
.preview-panel {
  border-bottom: 3px solid #1BA9A8;
  background: #111;
  display: flex;
  flex-direction: column;
}
.preview-panel-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  background: #222;
  color: #ccc;
  font-size: 0.85em;
}
.preview-panel-bar span { flex: 1; }
.btn-refresh, .btn-close-preview {
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.2);
  color: #ccc;
  padding: 4px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.85em;
  transition: background 0.2s;
}
.btn-refresh:hover, .btn-close-preview:hover { background: rgba(255,255,255,0.2); }
.preview-iframe {
  width: 100%;
  height: 60vh;
  border: none;
  background: white;
}

/* DÉGRADÉ HERO */
.gradient-editor {
  background: #f8fefe;
  border: 1px solid #c5e8e8;
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 16px;
}
.gradient-label {
  font-weight: 600;
  font-size: 0.88em;
  color: #444;
  display: block;
  margin-bottom: 10px;
}
.gradient-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.preset-swatch {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  border: 2px solid rgba(0,0,0,0.1);
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.preset-swatch.active { outline: 3px solid #333; outline-offset: 2px; }
.preset-swatch:hover {
  transform: scale(1.15);
  box-shadow: 0 3px 10px rgba(0,0,0,0.2);
}
.gradient-preview {
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 0.85em;
  font-weight: 600;
  text-shadow: 0 1px 3px rgba(0,0,0,0.3);
}

/* COLOR INPUT */
.color-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.input-color {
  width: 44px;
  height: 36px;
  border-radius: 6px;
  border: 2px solid #ddd;
  padding: 2px;
  cursor: pointer;
  background: none;
}

/* INLINE TOGGLE (boutons) */
.inline-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-weight: normal !important;
}
.inline-toggle input[type="checkbox"] { display: none; }

/* RÉORDONNER BLOCS */
.bloc-reorder {
  display: flex;
  gap: 2px;
}
.reorder-btn {
  background: #f0f0f0;
  border: 1px solid #ddd;
  border-radius: 5px;
  width: 26px;
  height: 26px;
  cursor: pointer;
  font-size: 0.85em;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  color: #555;
}
.reorder-btn:hover:not(:disabled) { background: #1BA9A8; color: white; border-color: #1BA9A8; }
.reorder-btn:disabled { opacity: 0.3; cursor: not-allowed; }

/* -- PALETTE COULEURS SUGGÉRÉES -------------------------------------------- */
.color-palette {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-left: 10px;
  align-items: center;
}
.palette-swatch {
  width: 36px;
  height: 36px;
  border: 2px solid #ccc;
  border-radius: 6px;
  cursor: pointer;
  padding: 0;
  transition: transform 0.1s, border-color 0.1s;
}
.palette-swatch:hover {
  transform: scale(1.2);
  border-color: #1BA9A8;
}

/* -- ÉDITEUR HORAIRES ------------------------------------------------------ */
.horaires-intro {
  color: #666; font-size: 0.9em; margin-bottom: 16px; line-height: 1.5;
}
.regle-bloc {
  background: #f9fafb;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.regle-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.regle-header strong { color: #1BA9A8; font-size: 0.95em; }
.btn-remove-regle {
  background: none;
  border: 1px solid #E95E5E;
  color: #E95E5E;
  border-radius: 50%;
  width: 24px; height: 24px;
  cursor: pointer;
  font-size: 0.8em;
  line-height: 1;
  display: flex; align-items: center; justify-content: center;
}
.btn-remove-regle:hover { background: #fff0f0; }
.regle-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.regle-row label { font-size: 0.85em; color: #555; min-width: 80px; }
.regle-select {
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 0.9em;
  background: white;
}
.semaines-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.semaine-btn {
  border: 2px solid #ddd;
  border-radius: 6px;
  background: white;
  color: #555;
  padding: 4px 10px;
  font-size: 0.82em;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.15s;
}
.semaine-btn.active {
  border-color: #1BA9A8;
  background: #1BA9A8;
  color: white;
}
.btn-add-regle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding: 8px 14px;
  border: 2px dashed #1BA9A8;
  border-radius: 8px;
  background: none;
  color: #1BA9A8;
  font-size: 0.9em;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-add-regle:hover { background: #f0fafa; }

/* -- APERÇU CALENDRIER ---------------------------------------------------- */
.cal-preview {
  margin-top: 20px;
  padding: 14px;
  background: #f9fafb;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
}
.cal-preview h4 { color: #1BA9A8; font-size: 0.9em; margin-bottom: 10px; }
.cal-preview-grid { display: flex; flex-wrap: wrap; gap: 8px; }
.cal-preview-item {
  background: white;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 0.82em;
  border-left: 3px solid #1BA9A8;
  display: flex; flex-direction: column; gap: 2px;
}
.cal-preview-item.mercredi { border-left-color: #1BA9A8; }
.cal-preview-item.samedi   { border-left-color: #E95E5E; }
.cal-day { font-weight: 700; text-transform: capitalize; color: #1BA9A8; font-size: 0.85em; }
.cal-preview-item.samedi .cal-day { color: #E95E5E; }
.cal-date { color: #444; }

/* -- LISTES ÉDITABLES (products) ------------------------------------------- */
.items-list { display: flex; flex-direction: column; gap: 6px; }
.items-row { display: flex; align-items: center; gap: 8px; }

/* DRAG & DROP */
.site-bloc.dragging { opacity: 0.4; }
.site-bloc.drag-over { border-color: #1BA9A8; box-shadow: 0 0 0 2px #1BA9A8; }
.site-bloc.bloc-fixed { cursor: default; }
.site-bloc.bloc-fixed .bloc-header { cursor: pointer; }
.site-bloc {
  background: white;
  border: 2px solid #eee;
  border-radius: 12px;
  margin-bottom: 12px;
  overflow: hidden;
  transition: border-color 0.2s;
}
.site-bloc:hover { border-color: #c5e8e8; }

.bloc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  cursor: pointer;
  user-select: none;
  gap: 12px;
}
.bloc-header:hover { background: #f8fefe; }

.bloc-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}
.bloc-icon {
  font-size: 1.4em;
  flex-shrink: 0;
}
.bloc-title {
  display: block;
  font-size: 0.95em;
  color: #222;
}
.bloc-desc {
  display: block;
  font-size: 0.78em;
  color: #999;
  margin-top: 2px;
}

.bloc-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.bloc-chevron {
  font-size: 0.75em;
  color: #aaa;
}

/* Toggle switch */
.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
}
.visibility-toggle input[type="checkbox"] { display: none; }
.toggle-track {
  width: 38px;
  height: 22px;
  background: #ddd;
  border-radius: 11px;
  position: relative;
  transition: background 0.2s;
  flex-shrink: 0;
}
.visibility-toggle input:checked + .toggle-track { background: #1BA9A8; }
.toggle-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: white;
  transition: left 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.visibility-toggle input:checked + .toggle-track .toggle-thumb { left: 19px; }
.toggle-text {
  font-size: 0.8em;
  color: #666;
  white-space: nowrap;
}

/* Nav toggle (smaller) */
.nav-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}
.nav-toggle input[type="checkbox"] { display: none; }
.toggle-track.sm {
  width: 30px;
  height: 18px;
}
.toggle-track.sm .toggle-thumb {
  width: 12px;
  height: 12px;
  top: 3px;
  left: 3px;
}
.nav-toggle input:checked + .toggle-track { background: #1BA9A8; }
.nav-toggle input:checked + .toggle-track .toggle-thumb { left: 15px; }
.nav-toggle .toggle-text {
  font-size: 0.75em;
  min-width: 2em;
}

.bloc-body {
  border-top: 1px solid #f0f0f0;
  padding: 18px;
  background: #fafafa;
}
.bloc-no-fields { padding: 12px 18px; }

.bloc-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}
/* ── Vignettes simplifiées ── */
.gallery-thumb--clickable {
  cursor: pointer;
  position: relative;
}
.gallery-thumb--clickable:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0,0,0,0.18);
}
.thumb-badges {
  position: absolute;
  top: 6px;
  left: 6px;
  display: flex;
  gap: 4px;
  pointer-events: none;
}
.badge {
  font-size: 0.75em;
  border-radius: 10px;
  padding: 2px 7px;
  font-weight: 600;
  backdrop-filter: blur(4px);
}
.badge-gallery {
  background: rgba(255,255,255,0.85);
}
.badge-nobg {
  background: rgba(27,169,168,0.85);
  color: #fff;
}
.badge-hidden {
  background: rgba(0,0,0,0.55);
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.gallery-tab-filter {
  display: flex;
  gap: 4px;
}
.gtab {
  padding: 5px 12px;
  border-radius: 16px;
  border: 1.5px solid #ddd;
  background: #fff;
  font-size: 0.82em;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  color: #666;
  transition: all 0.15s;
}
.gtab.active {
  background: var(--primary-teal);
  color: #fff;
  border-color: var(--primary-teal);
}
.gtab:not(.active):hover { border-color: var(--primary-teal); color: var(--primary-teal); }

/* ── Drawer ── */
.photo-drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  z-index: 9000;
  display: flex;
  justify-content: flex-end;
}
.photo-drawer {
  width: min(420px, 95vw);
  height: 100%;
  background: #fff;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  box-shadow: -4px 0 24px rgba(0,0,0,0.18);
  animation: drawerSlide 0.22s ease;
}
@keyframes drawerSlide {
  from { transform: translateX(100%); }
  to   { transform: translateX(0); }
}
.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px 0;
  flex-shrink: 0;
}
.drawer-close {
  background: none;
  border: none;
  font-size: 1.3em;
  cursor: pointer;
  color: #888;
  line-height: 1;
  padding: 4px 8px;
}
.drawer-close:hover { color: #333; }
.drawer-suggest {
  background: linear-gradient(135deg, #1BA9A8, #0e7776);
  border: none;
  color: #fff;
  border-radius: 20px;
  padding: 6px 14px;
  font-size: 0.85em;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: opacity 0.15s;
}
.drawer-suggest:disabled { opacity: 0.6; cursor: default; }
.drawer-suggest:not(:disabled):hover { opacity: 0.88; }
.drawer-suggest-error {
  margin: 6px 16px 0;
  font-size: 0.82em;
  color: #e53e3e;
  flex-shrink: 0;
}
.drawer-img-wrap {
  padding: 12px 40px;
  background: #f5f5f5;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-shrink: 0;
  height: 260px;
  position: relative;
}
.drawer-img {
  max-width: 100%;
  max-height: 236px;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 8px;
  display: block;
}
.drawer-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(255,255,255,0.95);
  border: none;
  border-radius: 50%;
  width: 34px;
  height: 34px;
  font-size: 1.4em;
  line-height: 1;
  cursor: pointer;
  color: #444;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 6px rgba(0,0,0,0.2);
  transition: background 0.15s, color 0.15s;
  z-index: 5;
}
.drawer-nav:hover { background: var(--primary-teal); color: #fff; }
.drawer-nav-prev { left: 6px; }
.drawer-nav-next { right: 6px; }
.drawer-counter {
  text-align: center;
  font-size: 0.78em;
  color: #999;
  padding: 4px 0 0;
  flex-shrink: 0;
}
.drawer-controls {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.drawer-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.drawer-col {
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.toggle-row {
  font-weight: 600;
  cursor: pointer;
  font-size: 0.95em;
}
.toggle-row input[type=checkbox] { accent-color: var(--primary-teal); width: 18px; height: 18px; cursor: pointer; }
.drawer-label {
  font-size: 0.82em;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #888;
  font-weight: 600;
  min-width: 60px;
}
.drawer-radio-group {
  display: flex;
  gap: 8px;
}
.drawer-radio {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border: 2px solid #e0e0e0;
  border-radius: 20px;
  cursor: pointer;
  font-size: 0.9em;
  font-weight: 500;
  transition: border-color 0.15s, background 0.15s;
}
.drawer-radio input { display: none; }
.drawer-radio.active {
  border-color: var(--primary-teal);
  background: rgba(27,169,168,0.08);
  color: var(--primary-teal);
  font-weight: 700;
}
.drawer-btn {
  padding: 7px 16px;
  border-radius: 20px;
  font-size: 0.9em;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}
.btn-outline {
  border: 2px solid var(--primary-teal);
  color: var(--primary-teal);
  background: none;
}
.btn-outline:hover { background: var(--primary-teal); color: #fff; }
.btn-outline-active {
  border: 2px solid #e07b39;
  color: #e07b39;
  background: none;
}
.btn-outline-active:hover { background: #e07b39; color: #fff; }
.drawer-danger { margin-top: 8px; padding-top: 16px; border-top: 1px solid #eee; }
.btn-delete-photo {
  background: none;
  border: 2px solid #e53e3e;
  color: #e53e3e;
  border-radius: 20px;
  padding: 7px 18px;
  font-size: 0.9em;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}
.btn-delete-photo:hover { background: #e53e3e; color: #fff; }

/* Galerie : choix Boutique / Articles */
.gallery-choice { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 14px; }
.gallery-choice-card { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; padding: 14px; border: 2px solid #dde5e5; border-radius: 12px; background: #fff; font: inherit; cursor: pointer; }
.gallery-choice-card span:last-child { font-size: 0.85em; color: #666; }
.gallery-choice-card .gc-icon { font-size: 1.6em; }
.gallery-choice-card.active { border-color: var(--primary-teal); background: #eef9f9; box-shadow: 0 0 0 2px var(--primary-teal) inset; }
.gallery-warning { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; margin-bottom: 12px; border-radius: 10px; background: #fff6e5; border: 1px solid #f2c66d; }
</style>
