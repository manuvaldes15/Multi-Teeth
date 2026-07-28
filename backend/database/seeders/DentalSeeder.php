<?php

namespace Database\Seeders;

use App\Models\ConditionState;
use App\Models\DentalCondition;
use App\Models\Disease;
use App\Models\ToothSurface;
use Illuminate\Database\Seeder;

class DentalSeeder extends Seeder
{
    /**
     * Solo catálogos base del sistema (necesarios para que el odontograma funcione).
     * No carga pacientes, tratamientos, presupuestos ni citas de demo.
     */
    public function run(): void
    {
        $this->seedCatalogs();
        $this->seedDiseases();

        $this->command?->info('DentalSeeder: catálogos del odontograma y enfermedades base cargados.');
    }

    private function seedCatalogs(): void
    {
        // Superficies / áreas del diente.
        $surfaces = [
            ['code' => 'mesial', 'name' => 'Mesial', 'sort' => 1],
            ['code' => 'distal', 'name' => 'Distal', 'sort' => 2],
            ['code' => 'oclusal', 'name' => 'Oclusal / Incisal', 'sort' => 3],
            ['code' => 'vestibular', 'name' => 'Vestibular / Bucal', 'sort' => 4],
            ['code' => 'lingual', 'name' => 'Lingual / Palatino', 'sort' => 5],
        ];
        foreach ($surfaces as $s) {
            ToothSurface::updateOrCreate(['code' => $s['code']], $s);
        }

        // Estados de una condición.
        $states = [
            ['code' => 'bueno', 'name' => 'Bueno', 'color' => '#22c55e', 'sort' => 1],
            ['code' => 'regular', 'name' => 'Regular', 'color' => '#eab308', 'sort' => 2],
            ['code' => 'malo', 'name' => 'Malo', 'color' => '#ef4444', 'sort' => 3],
            ['code' => 'defectuoso', 'name' => 'Defectuoso', 'color' => '#f97316', 'sort' => 4],
        ];
        foreach ($states as $s) {
            ConditionState::updateOrCreate(['code' => $s['code']], $s);
        }

        // Condiciones dentales (leyenda de estados con color). Globales (tenant_id null).
        $conditions = [
            ['code' => 'sano', 'name' => 'Sano', 'color' => '#e5e7eb', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'caries', 'name' => 'Caries', 'color' => '#ef4444', 'applies_to' => 'surface', 'has_state' => false],
            ['code' => 'obturado', 'name' => 'Obturado', 'color' => '#3b82f6', 'applies_to' => 'surface', 'has_state' => true],
            ['code' => 'obturado_defectuoso', 'name' => 'Obturado (Defectuoso)', 'color' => '#f97316', 'applies_to' => 'surface', 'has_state' => false],
            ['code' => 'obturado_resina', 'name' => 'Obturado (Resina/Amalgama)', 'color' => '#6366f1', 'applies_to' => 'surface', 'has_state' => true],
            ['code' => 'corona', 'name' => 'Corona', 'color' => '#eab308', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'corona_metal', 'name' => 'Corona (Metal)', 'color' => '#9ca3af', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'corona_libre_metal', 'name' => 'Corona (Libre de metal)', 'color' => '#a855f7', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'implante', 'name' => 'Implante', 'color' => '#14b8a6', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'protesis_fija', 'name' => 'Prótesis fija', 'color' => '#22c55e', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'exodoncia', 'name' => 'Indicado para exodoncia', 'color' => '#92400e', 'applies_to' => 'tooth', 'has_state' => false],
            ['code' => 'faltante', 'name' => 'Faltante', 'color' => '#111827', 'applies_to' => 'tooth', 'has_state' => false],
        ];
        foreach ($conditions as $i => $c) {
            DentalCondition::updateOrCreate(
                ['tenant_id' => null, 'code' => $c['code']],
                array_merge($c, ['is_system' => true, 'sort' => $i + 1]),
            );
        }
    }

    private function seedDiseases(): void
    {
        // Enfermedades base para el cuadro médico (genéricas, globales).
        $diseases = [
            'Diabetes', 'Hipertensión arterial', 'Alergia a antibióticos',
            'Problemas cardíacos', 'Asma', 'Embarazo', 'Trastornos de coagulación',
        ];
        foreach ($diseases as $name) {
            Disease::updateOrCreate(['tenant_id' => null, 'name' => $name], ['is_system' => true]);
        }
    }
}
