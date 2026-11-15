import {expect,it} from 'vitest';
import {hasCompletedFinalTutorialCloseout} from './guidedTutorial';
it('recognizes the completed first-day walkthrough without legacy hatch milestones',()=>{expect(hasCompletedFinalTutorialCloseout({experience:'first_day',completed:true,milestonesCompleted:[]})).toBe(true);expect(hasCompletedFinalTutorialCloseout({experience:'first_day',completed:false,dismissed:true})).toBe(false);});
it('keeps legacy completion requirements intact',()=>{expect(hasCompletedFinalTutorialCloseout({completed:true})).toBe(false);expect(hasCompletedFinalTutorialCloseout({completed:true,completedSteps:['mentor_closeout']})).toBe(true);});
