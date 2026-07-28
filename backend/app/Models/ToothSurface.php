<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class ToothSurface extends Model
{
    use HasUuids;

    protected $fillable = ['code', 'name', 'sort'];
}
