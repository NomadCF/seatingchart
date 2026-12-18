const ModernizationSuite = (() => {
  let installed = false;
  let reconcileDraft = null;
  let selectedCandidateIndex = -1;
  let safeSharePreset = '';

  // @include:students/requirements.js

  // @include:seating/placement-score.js


  // @include:seating/generator-worker.js


  // @include:seating/candidate-preview.js


  // @include:seating/generate-candidates.js

  // @include:seating/placement-explanation.js

  // @include:seating/keyboard-placement.js

  // @include:students/class-rollover.js

  // @include:students/reconcile.js

  // @include:storage/safe-sharing.js

  // @include:storage/verification-and-conflicts.js

  // @include:core/diagnostics.js

  // @include:room/alignment-guides.js

  // @include:room/group-and-arrange.js

  // @include:room/overlap-check.js

  // @include:room/minimap-and-history.js

  function enhanceRenderedWorkspace() {
    enhanceSeatExplanations(); enhanceKeyboardTargets();
    if (state.layoutMode === 'freeform') {
      renderFreeformPrintBoundaries();
      updateFreeformMinimap();
      onFreeformSelectionChanged();
      document.querySelectorAll('.freeform-object[data-group-id]').forEach(node => {
        const group=(state.freeformLayout?.groups||[]).find(item=>item.id===node.dataset.groupId);
        if(group && !node.querySelector('.freeform-group-badge')){const badge=document.createElement('span');badge.className='freeform-group-badge no-print';badge.textContent=group.name;badge.title=`Named group: ${group.name}. Alt-click to select only this object.`;node.appendChild(badge);}
      });
    }
  }

  function installEvents() {
    el('closeSeatingCandidateBtn')?.addEventListener('click',()=>{stopSeatingWorker('Generation canceled.');el('seatingCandidateModal')?.classList.remove('show');});
    el('cancelSeatingWorkerBtn')?.addEventListener('click',()=>stopSeatingWorker('Generation canceled. The current chart was not changed.'));
    el('generateMoreCandidatesBtn')?.addEventListener('click',()=>startCandidateGeneration(uiState.seatingCandidateMode,{ anotherBatch:true }));
    el('acceptSeatingCandidateBtn')?.addEventListener('click',applySelectedCandidate);
    el('seatingCandidateGrid')?.addEventListener('click',event=>{const button=event.target.closest('[data-select-candidate]');if(!button)return;selectedCandidateIndex=Number(button.dataset.selectCandidate);renderCandidateCards();});
    el('closePlacementWhyBtn')?.addEventListener('click',()=>el('placementWhyModal')?.classList.remove('show'));
    el('classToolsBtn')?.addEventListener('click',openClassTools); el('closeClassToolsBtn')?.addEventListener('click',()=>el('classToolsModal')?.classList.remove('show')); el('saveClassDetailsBtn')?.addEventListener('click',saveClassDetails); el('toggleArchiveClassBtn')?.addEventListener('click',toggleClassArchive); el('createRolloverClassBtn')?.addEventListener('click',createRolloverClass); el('showArchivedClassesToggle')?.addEventListener('change',event=>{uiState.pageSettings.showArchivedClasses=event.target.checked;schedulePageSettingsPersistence('class-view');renderClassManager();});
    el('reconcileRosterBtn')?.addEventListener('click',()=>el('reconcileRosterFile')?.click()); el('reconcileRosterFile')?.addEventListener('change',event=>{openRosterReconcileFile(event.target.files?.[0]);event.target.value='';}); el('closeRosterReconcileBtn')?.addEventListener('click',()=>el('rosterReconcileModal')?.classList.remove('show')); el('cancelRosterReconcileBtn')?.addEventListener('click',()=>el('rosterReconcileModal')?.classList.remove('show')); el('applyRosterReconcileBtn')?.addEventListener('click',applyRosterReconcile);
    el('closeSafeShareBtn')?.addEventListener('click',()=>el('safeShareModal')?.classList.remove('show')); el('safeShareGrid')?.addEventListener('click',event=>{const button=event.target.closest('[data-safe-share-preset]');if(button)exportSafeShare(button.dataset.safeSharePreset);}); ['shareIncludeIds','shareIncludeGrades','shareIncludePublicNotes','shareIncludeSubNotes','shareIncludePrivateNotes','shareIncludeRequirements'].forEach(id=>el(id)?.addEventListener('change',()=>{if(safeSharePreset==='support'&&el('safeSharePreview'))el('safeSharePreview').textContent=safeShareDescription('support');}));
    el('closeBackupVerificationBtn')?.addEventListener('click',()=>el('backupVerificationModal')?.classList.remove('show'));
    el('saveConflictCancelBtn')?.addEventListener('click',()=>{uiState.pendingSaveConflict?.cancel?.();uiState.pendingSaveConflict=null;el('saveConflictModal')?.classList.remove('show');});
    el('saveConflictOverwriteBtn')?.addEventListener('click',()=>{const cb=uiState.pendingSaveConflict?.overwrite;uiState.pendingSaveConflict=null;el('saveConflictModal')?.classList.remove('show');cb?.();});
    el('saveConflictCopyBtn')?.addEventListener('click',()=>{const cb=uiState.pendingSaveConflict?.copy;uiState.pendingSaveConflict=null;el('saveConflictModal')?.classList.remove('show');cb?.();});
    el('saveConflictMergeBtn')?.addEventListener('click',()=>{const cb=uiState.pendingSaveConflict?.merge;uiState.pendingSaveConflict=null;el('saveConflictModal')?.classList.remove('show');cb?.();});
    el('saveConflictReviewBtn')?.addEventListener('click',()=>{exportAndDownload('all');});
    el('deploymentDiagnosticsBtn')?.addEventListener('click',()=>{el('deploymentDiagnosticsModal')?.classList.add('show');renderDeploymentDiagnostics();}); el('closeDeploymentDiagnosticsBtn')?.addEventListener('click',()=>el('deploymentDiagnosticsModal')?.classList.remove('show')); el('refreshDeploymentDiagnosticsBtn')?.addEventListener('click',renderDeploymentDiagnostics); el('requestPersistentStorageBtn')?.addEventListener('click',requestPersistentStorage);
    el('openFreeformWorkspaceBtn')?.addEventListener('click',openFreeformWorkspaceTools);
    el('closeFreeformWorkspaceBtn')?.addEventListener('click',()=>el('freeformWorkspaceModal')?.classList.remove('show'));
    el('createFreeformGroupBtn')?.addEventListener('click',()=>createFreeformGroup());
    el('groupFreeformSelectionBtn')?.addEventListener('click',quickCreateFreeformGroup);
    el('ungroupFreeformBtn')?.addEventListener('click',ungroupFreeformSelection);
    el('ungroupFreeformSelectionInlineBtn')?.addEventListener('click',ungroupFreeformSelection);
    el('lockFreeformGroupBtn')?.addEventListener('click',toggleSelectedFreeformGroupLock);
    el('selectFreeformGroupBtn')?.addEventListener('click',selectFreeformGroupFromControl);
    document.querySelectorAll('[data-freeform-layer]').forEach(button=>button.addEventListener('click',()=>moveFreeformLayer(button.dataset.freeformLayer)));
    document.querySelectorAll('[data-freeform-arrange],[data-freeform-inline-arrange]').forEach(button=>button.addEventListener('click',()=>applyFreeformArrange(button.dataset.freeformArrange || button.dataset.freeformInlineArrange)));
    el('fitFreeformRoomBtn')?.addEventListener('click',fitFreeformRoom);
    el('fitFreeformSelectionBtn')?.addEventListener('click',fitFreeformSelection);
    el('resetFreeformViewBtn')?.addEventListener('click',resetFreeformView);
    el('findFreeformStudentBtn')?.addEventListener('click',findFreeformStudent);
    el('toggleFreeformMinimapBtn')?.addEventListener('click',toggleFreeformMinimap);
    el('saveRoomVersionBtn')?.addEventListener('click',()=>saveRoomVersion());
    el('roomHistoryList')?.addEventListener('click',event=>{const restore=event.target.closest('[data-restore-room-version]');const remove=event.target.closest('[data-delete-room-version]');if(restore)restoreRoomVersion(restore.dataset.restoreRoomVersion);if(remove)deleteRoomVersion(remove.dataset.deleteRoomVersion);});
    el('applyFreeformPrintSettingsBtn')?.addEventListener('click',applyFreeformPrintSettings);
    el('openFreeformAuditBtn')?.addEventListener('click',openFreeformAudit);
    el('closeFreeformAuditBtn')?.addEventListener('click',()=>el('freeformAuditModal')?.classList.remove('show'));
    el('refreshFreeformAuditBtn')?.addEventListener('click',renderFreeformAudit);
    el('resolveFreeformOverlapsBtn')?.addEventListener('click',resolveFreeformOverlaps);
    el('clearFreeformAuditHighlightsBtn')?.addEventListener('click',clearAuditHighlights);
    el('freeformAuditResults')?.addEventListener('click',event=>{const item=event.target.closest('[data-audit-finding]');if(item)highlightAuditFinding(item.dataset.auditFinding);});
    el('cancelKeyboardCarryBtn')?.addEventListener('click',()=>setKeyboardCarry(''));
    document.addEventListener('keydown',onKeyboardPlacement,true);
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||document.body.classList.contains('cp-live')||uiState.visibilityMode||uiState.pageLocked||
         state.layoutMode!=='freeform'||event.target.closest('#classroom,input,textarea,select,[contenteditable=true]')||
         document.querySelector('.modal-backdrop.show'))return;
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='g'){event.preventDefault();event.shiftKey?ungroupFreeformSelection():createFreeformGroup();}
      if((event.ctrlKey||event.metaKey)&&event.key===']'){event.preventDefault();moveFreeformLayer(event.shiftKey?'front':'forward');}
      if((event.ctrlKey||event.metaKey)&&event.key==='['){event.preventDefault();moveFreeformLayer(event.shiftKey?'back':'backward');}
      if(event.key.toLowerCase()==='f'&&event.altKey){event.preventDefault();fitFreeformSelection();}
    },true);
    document.body.addEventListener('click',event=>{const why=event.target.closest('[data-placement-why]');if(why){event.preventDefault();event.stopPropagation();openPlacementWhy(why.dataset.placementWhy,why.dataset.cellKey);}});
  }

  function install() {
    if (installed) return;
    installed = true;
    DialogManager.install();
    renderSafeSharePresets();
    installEvents();
    if (el('generatorSeedInput')) el('generatorSeedInput').value = pageSettings().generatorSeed || '';
    if (el('generatorCandidateCount')) el('generatorCandidateCount').value = String(pageSettings().generatorCandidateCount || 3);
    if (el('generatorAttemptsInput')) el('generatorAttemptsInput').value = String(pageSettings().generatorAttempts || 180);
    uiState.freeformAuditObjectIds = new Set();
    document.body.dataset.modernizationV3 = 'installed';
  }

  return Object.freeze({
    install,
    populateStudentRequirements,
    readStudentRequirements,
    studentRequirementPills,
    requirementScore,
    startCandidateGeneration,
    buildGeneratorSeats,
    generatorWorkerSource,
    openPlacementWhy,
    enhanceRenderedWorkspace,
    openClassTools,
    recordBackupVerification,
    saveConflict,
    linkedFileConflict,
    googleDriveConflict,
    renderDeploymentDiagnostics,
    applyMagneticAlignment,
    clearAlignmentGuides,
    updateFreeformMinimap,
    onFreeformSelectionChanged,
    handleSeatOverlapSettingChanged,
    auditFreeformLayout,
    resolveFreeformOverlaps,
    saveRoomVersion,
    openFreeformWorkspaceTools,
    openFreeformAudit,
    toggleFreeformMinimap,
    createFreeformGroup,
    quickCreateFreeformGroup,
    ungroupFreeformSelection,
    toggleSelectedFreeformGroupLock,
    sanitizedShareDocument,
    openSafeShare: () => { renderSafeSharePresets(); el('safeShareModal')?.classList.add('show'); }
  });
})();


