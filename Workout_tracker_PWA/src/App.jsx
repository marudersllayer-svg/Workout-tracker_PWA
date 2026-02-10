import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Play, Save, CheckCircle, Circle, History, TrendingUp } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function WorkoutTracker() {
  const [exercises, setExercises] = useState([]);
  const [workoutPlans, setWorkoutPlans] = useState([]);
  const [workoutHistory, setWorkoutHistory] = useState([]);
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [view, setView] = useState('exercises');
  const [newExerciseName, setNewExerciseName] = useState('');
  const [newPlanName, setNewPlanName] = useState('');
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [chartConfig, setChartConfig] = useState({ exercise: null, metric: 'max' });

  // FIXED: Load data using standard localStorage
  useEffect(() => {
    const exercisesData = localStorage.getItem('exercises');
    const plansData = localStorage.getItem('workout_plans');
    const historyData = localStorage.getItem('workout_history');
    
    if (exercisesData) setExercises(JSON.parse(exercisesData));
    if (plansData) setWorkoutPlans(JSON.parse(plansData));
    if (historyData) setWorkoutHistory(JSON.parse(historyData));
  }, []);

  // FIXED: Sync functions for saving
  const saveExercises = (updatedExercises) => {
    setExercises(updatedExercises);
    localStorage.setItem('exercises', JSON.stringify(updatedExercises));
  };

  const savePlans = (updatedPlans) => {
    setWorkoutPlans(updatedPlans);
    localStorage.setItem('workout_plans', JSON.stringify(updatedPlans));
  };

  const saveHistory = (updatedHistory) => {
    setWorkoutHistory(updatedHistory);
    localStorage.setItem('workout_history', JSON.stringify(updatedHistory));
  };

  const addExercise = () => {
    if (newExerciseName.trim()) {
      const newExercise = { id: Date.now().toString(), name: newExerciseName.trim() };
      saveExercises([...exercises, newExercise]);
      setNewExerciseName('');
    }
  };

  const deleteExercise = (id) => {
    saveExercises(exercises.filter(ex => ex.id !== id));
  };

  const createPlan = () => {
    if (newPlanName.trim() && selectedExercises.length > 0) {
      const newPlan = {
        id: Date.now().toString(),
        name: newPlanName.trim(),
        exercises: selectedExercises.map(ex => ({
          ...ex,
          history: [],
          markedProgress: false
        }))
      };
      savePlans([...workoutPlans, newPlan]);
      setNewPlanName('');
      setSelectedExercises([]);
      setView('plans');
    }
  };

  const addExerciseToPlan = (exercise) => {
    setSelectedExercises([...selectedExercises, {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      sets: 3
    }]);
  };

  const removeFromPlan = (index) => {
    setSelectedExercises(selectedExercises.filter((_, i) => i !== index));
  };

  const updateSets = (index, sets) => {
    const updated = [...selectedExercises];
    updated[index].sets = parseInt(sets) || 1;
    setSelectedExercises(updated);
  };

  const loadWorkout = (plan) => {
    const lastSession = [...workoutHistory].reverse().find(w => w.planId === plan.id);
    
    const workout = {
      planId: plan.id,
      planName: plan.name,
      exercises: plan.exercises.map(ex => {
        const wasMarkedProgress = lastSession?.exercises.find(
          e => e.exerciseId === ex.exerciseId
        )?.markedProgress || false;
        
        return {
          ...ex,
          currentSets: Array(ex.sets).fill(null).map(() => ({ reps: '', weight: '' })),
          previousSets: ex.history.length > 0 ? ex.history[ex.history.length - 1] : null,
          markedProgress: false,
          shouldProgress: wasMarkedProgress
        };
      })
    };
    setActiveWorkout(workout);
    setView('workout');
  };

  const updateWorkoutSet = (exerciseIndex, setIndex, field, value) => {
    const updated = { ...activeWorkout };
    updated.exercises[exerciseIndex].currentSets[setIndex][field] = value;
    setActiveWorkout(updated);
  };

  const toggleProgress = (exerciseIndex) => {
    const updated = { ...activeWorkout };
    updated.exercises[exerciseIndex].markedProgress = !updated.exercises[exerciseIndex].markedProgress;
    setActiveWorkout(updated);
  };

  const saveWorkout = () => {
    const planIndex = workoutPlans.findIndex(p => p.id === activeWorkout.planId);
    if (planIndex === -1) return;

    const updatedPlans = [...workoutPlans];
    const plan = updatedPlans[planIndex];

    const historyEntry = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      planId: activeWorkout.planId,
      planName: activeWorkout.planName,
      exercises: []
    };

    activeWorkout.exercises.forEach((ex, idx) => {
      const planExercise = plan.exercises[idx];
      const completedSets = ex.currentSets.filter(set => set.reps || set.weight);
      
      if (completedSets.length > 0) {
        planExercise.history.push(completedSets);
        historyEntry.exercises.push({
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          sets: completedSets,
          markedProgress: ex.markedProgress
        });
      }
    });

    savePlans(updatedPlans);
    saveHistory([...workoutHistory, historyEntry]);
    
    alert('Workout saved!');
    setActiveWorkout(null);
    setView('plans');
  };

  const deletePlan = (id) => {
    savePlans(workoutPlans.filter(p => p.id !== id));
  };

  const generateChartData = (exerciseId, metric) => {
    const exerciseName = exercises.find(ex => ex.id === exerciseId)?.name || 'Unknown';
    
    return workoutHistory
      .filter(workout => workout.exercises.some(ex => ex.exerciseId === exerciseId))
      .map(workout => {
        const exercise = workout.exercises.find(ex => ex.exerciseId === exerciseId);
        if (!exercise) return null;

        let value;
        if (metric === 'max') {
          value = Math.max(...exercise.sets.map(set => parseFloat(set.weight) || 0));
        } else {
          value = exercise.sets.reduce((sum, set) => {
            return sum + (parseFloat(set.reps) || 0) * (parseFloat(set.weight) || 0);
          }, 0);
        }

        return {
          date: new Date(workout.date).toLocaleDateString(),
          value: value,
          exerciseName: exerciseName
        };
      })
      .filter(Boolean);
  };

  const getExercisesFromHistory = () => {
    const exerciseIds = new Set();
    workoutHistory.forEach(workout => {
      workout.exercises.forEach(ex => exerciseIds.add(ex.exerciseId));
    });
    return Array.from(exerciseIds).map(id => 
      exercises.find(ex => ex.id === id)
    ).filter(Boolean);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 pb-20">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-indigo-900 mb-6 text-center">💪 FitTrack PWA</h1>

        {/* View Switching */}
        {view !== 'workout' && (
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            {['exercises', 'plans', 'create-plan', 'history'].map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`flex-shrink-0 px-4 py-2 rounded-full font-medium transition ${
                  view === v ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 shadow-sm'
                }`}
              >
                {v.charAt(0).toUpperCase() + v.slice(1).replace('-', ' ')}
              </button>
            ))}
          </div>
        )}

        {/* Exercises View */}
        {view === 'exercises' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
            <h2 className="text-xl font-bold mb-4">Exercise Library</h2>
            <div className="flex gap-2 mb-6">
              <input
                type="text"
                value={newExerciseName}
                onChange={(e) => setNewExerciseName(e.target.value)}
                placeholder="New exercise..."
                className="flex-1 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <button onClick={addExercise} className="bg-indigo-600 text-white p-2 rounded-xl">
                <Plus size={24} />
              </button>
            </div>
            <div className="space-y-3">
              {exercises.map(ex => (
                <div key={ex.id} className="flex justify-between items-center p-4 bg-gray-50 rounded-xl">
                  <span className="font-medium">{ex.name}</span>
                  <button onClick={() => deleteExercise(ex.id)} className="text-red-400">
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Plans View */}
        {view === 'plans' && (
          <div className="space-y-4">
            {workoutPlans.map(plan => (
              <div key={plan.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <p className="text-sm text-gray-500">{plan.exercises.length} exercises</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => loadWorkout(plan)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2">
                      <Play size={16} fill="currentColor" /> Start
                    </button>
                    <button onClick={() => deletePlan(plan.id)} className="p-2 text-gray-400">
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create Plan View */}
        {view === 'create-plan' && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
             <input
              type="text"
              value={newPlanName}
              onChange={(e) => setNewPlanName(e.target.value)}
              placeholder="Plan Name (e.g. Upper Body)"
              className="w-full text-xl font-bold mb-6 border-b border-gray-200 focus:border-indigo-500 outline-none pb-2"
            />
            <div className="space-y-4 mb-8">
              <h3 className="font-semibold text-gray-400 text-sm uppercase">Selected</h3>
              {selectedExercises.map((ex, i) => (
                <div key={i} className="flex items-center gap-4 bg-indigo-50 p-3 rounded-xl">
                  <span className="flex-1 font-medium">{ex.exerciseName}</span>
                  <input 
                    type="number" 
                    value={ex.sets} 
                    onChange={(e) => updateSets(i, e.target.value)}
                    className="w-12 p-1 rounded border border-indigo-200"
                  />
                  <button onClick={() => removeFromPlan(i)}><Trash2 size={18} className="text-red-400"/></button>
                </div>
              ))}
            </div>
            <h3 className="font-semibold text-gray-400 text-sm uppercase mb-3">Add Exercises</h3>
            <div className="grid grid-cols-1 gap-2">
              {exercises.map(ex => (
                <button 
                  key={ex.id} 
                  onClick={() => addExerciseToPlan(ex)}
                  className="text-left p-3 border border-gray-100 rounded-xl hover:bg-gray-50"
                >
                  + {ex.name}
                </button>
              ))}
            </div>
            <button 
              onClick={createPlan}
              className="w-full mt-8 bg-indigo-600 text-white py-4 rounded-2xl font-bold"
            >
              Save Workout Plan
            </button>
          </div>
        )}

        {/* Workout Mode */}
        {view === 'workout' && activeWorkout && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">{activeWorkout.planName}</h2>
              <button onClick={saveWorkout} className="bg-green-600 text-white px-6 py-2 rounded-xl font-bold">Save</button>
            </div>
            {activeWorkout.exercises.map((ex, exIdx) => (
              <div key={exIdx} className={`p-5 rounded-2xl ${ex.shouldProgress ? 'bg-green-50 border-2 border-green-200' : 'bg-white shadow-sm'}`}>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-lg">{ex.exerciseName}</h3>
                  <button onClick={() => toggleProgress(exIdx)}>
                    {ex.markedProgress ? <CheckCircle className="text-green-600"/> : <Circle className="text-gray-300"/>}
                  </button>
                </div>
                {ex.previousSets && (
                  <div className="text-xs text-indigo-600 font-medium mb-4">
                    Last: {ex.previousSets.map(s => `${s.reps}x${s.weight}kg`).join(', ')}
                  </div>
                )}
                <div className="space-y-3">
                  {ex.currentSets.map((set, sIdx) => (
                    <div key={sIdx} className="flex gap-2 items-center">
                      <span className="w-12 text-sm text-gray-400 font-bold">SET {sIdx+1}</span>
                      <input 
                        type="number" placeholder="Reps"
                        value={set.reps}
                        onChange={(e) => updateWorkoutSet(exIdx, sIdx, 'reps', e.target.value)}
                        className="flex-1 p-2 bg-gray-50 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <input 
                        type="number" placeholder="kg"
                        value={set.weight}
                        onChange={(e) => updateWorkoutSet(exIdx, sIdx, 'weight', e.target.value)}
                        className="flex-1 p-2 bg-gray-50 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* History & Analytics */}
        {view === 'history' && (
          <div className="space-y-6">
            {getExercisesFromHistory().length > 0 && (
              <div className="bg-white p-6 rounded-2xl shadow-sm">
                <div className="flex gap-4 mb-6">
                  <select 
                    className="flex-1 p-2 bg-gray-50 rounded-lg"
                    onChange={(e) => setChartConfig({...chartConfig, exercise: e.target.value})}
                  >
                    <option value="">Select Exercise</option>
                    {getExercisesFromHistory().map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                  </select>
                </div>
                {chartConfig.exercise && (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={generateChartData(chartConfig.exercise, chartConfig.metric)}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" hide />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="value" stroke="#4f46e5" strokeWidth={3} dot={{fill: '#4f46e5'}} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}
            
            <div className="space-y-4">
              {[...workoutHistory].reverse().map(log => (
                <div key={log.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                  <div className="flex justify-between mb-2">
                    <span className="font-bold">{log.planName}</span>
                    <span className="text-sm text-gray-400">{new Date(log.date).toLocaleDateString()}</span>
                  </div>
                  {log.exercises.map((e, i) => (
                    <div key={i} className="text-sm text-gray-600">
                      {e.exerciseName}: {e.sets.map(s => `${s.reps}x${s.weight}kg`).join(', ')}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}