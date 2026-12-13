'use strict';

window.ClassroomFeaturePackV66?.install();

window.initializeClassroomSeatingPlanner()
  .then(() => {
    window.ClassroomFeaturePackV66?.afterReady();
    Classroom.install();
    return window.GuidedLearningInstaller.install();
  })
  .catch(error => {
    window.AppAudit?.recordError?.('startup', error);
    throw error;
  });