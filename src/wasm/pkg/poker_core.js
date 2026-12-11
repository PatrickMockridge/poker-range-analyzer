/* @ts-self-types="./poker_core.d.ts" */

export class WasmEquitySession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmEquitySessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmequitysession_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    accepted() {
        const ret = wasm.wasmequitysession_accepted(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    done() {
        const ret = wasm.wasmequitysession_done(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    failed() {
        const ret = wasm.wasmequitysession_failed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    finish() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmequitysession_finish(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {Uint8Array} weights
     * @param {Int16Array} fixed
     * @param {Uint8Array} board
     * @param {number} trials
     * @param {number} seed
     */
    constructor(weights, fixed, board, trials, seed) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            const ptr0 = passArray8ToWasm0(weights, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passArray16ToWasm0(fixed, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            const ptr2 = passArray8ToWasm0(board, wasm.__wbindgen_export);
            const len2 = WASM_VECTOR_LEN;
            wasm.wasmequitysession_new(retptr, ptr0, len0, ptr1, len1, ptr2, len2, trials, seed);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeObject(r1);
            }
            this.__wbg_ptr = r0;
            WasmEquitySessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    seed() {
        const ret = wasm.wasmequitysession_seed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    snapshot() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmequitysession_snapshot(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} max_attempts
     */
    step(max_attempts) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmequitysession_step(retptr, this.__wbg_ptr, max_attempts);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeObject(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    target() {
        const ret = wasm.wasmequitysession_target(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) WasmEquitySession.prototype[Symbol.dispose] = WasmEquitySession.prototype.free;

export class WasmEvSession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmEvSessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmevsession_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    accepted() {
        const ret = wasm.wasmevsession_accepted(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    base_contributions_sum() {
        const ret = wasm.wasmevsession_base_contributions_sum(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} index
     * @returns {number}
     */
    candidate_call_amount(index) {
        const ret = wasm.wasmevsession_candidate_call_amount(this.__wbg_ptr, index);
        return ret;
    }
    /**
     * @returns {boolean}
     */
    done() {
        const ret = wasm.wasmevsession_done(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    failed() {
        const ret = wasm.wasmevsession_failed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    finish() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmevsession_finish(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} hero_index
     * @param {Float64Array} stack
     * @param {Float64Array} total_committed
     * @param {Float64Array} committed_street
     * @param {Uint8Array} all_in
     * @param {Uint8Array} folded
     * @param {Uint8Array} has_belief
     * @param {Float32Array} beliefs
     * @param {Int16Array} fixed
     * @param {Uint16Array} profile_index
     * @param {Float64Array} profiles
     * @param {Uint8Array} board
     * @param {Uint8Array} dead
     * @param {number} current_bet
     * @param {Float64Array} layer_amounts
     * @param {Uint32Array} layer_offsets
     * @param {Uint32Array} layer_players
     * @param {Uint8Array} candidate_kind
     * @param {Float64Array} candidate_amount
     * @param {number} trials
     * @param {number} seed
     */
    constructor(hero_index, stack, total_committed, committed_street, all_in, folded, has_belief, beliefs, fixed, profile_index, profiles, board, dead, current_bet, layer_amounts, layer_offsets, layer_players, candidate_kind, candidate_amount, trials, seed) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            const ptr0 = passArrayF64ToWasm0(stack, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passArrayF64ToWasm0(total_committed, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            const ptr2 = passArrayF64ToWasm0(committed_street, wasm.__wbindgen_export);
            const len2 = WASM_VECTOR_LEN;
            const ptr3 = passArray8ToWasm0(all_in, wasm.__wbindgen_export);
            const len3 = WASM_VECTOR_LEN;
            const ptr4 = passArray8ToWasm0(folded, wasm.__wbindgen_export);
            const len4 = WASM_VECTOR_LEN;
            const ptr5 = passArray8ToWasm0(has_belief, wasm.__wbindgen_export);
            const len5 = WASM_VECTOR_LEN;
            const ptr6 = passArrayF32ToWasm0(beliefs, wasm.__wbindgen_export);
            const len6 = WASM_VECTOR_LEN;
            const ptr7 = passArray16ToWasm0(fixed, wasm.__wbindgen_export);
            const len7 = WASM_VECTOR_LEN;
            const ptr8 = passArray16ToWasm0(profile_index, wasm.__wbindgen_export);
            const len8 = WASM_VECTOR_LEN;
            const ptr9 = passArrayF64ToWasm0(profiles, wasm.__wbindgen_export);
            const len9 = WASM_VECTOR_LEN;
            const ptr10 = passArray8ToWasm0(board, wasm.__wbindgen_export);
            const len10 = WASM_VECTOR_LEN;
            const ptr11 = passArray8ToWasm0(dead, wasm.__wbindgen_export);
            const len11 = WASM_VECTOR_LEN;
            const ptr12 = passArrayF64ToWasm0(layer_amounts, wasm.__wbindgen_export);
            const len12 = WASM_VECTOR_LEN;
            const ptr13 = passArray32ToWasm0(layer_offsets, wasm.__wbindgen_export);
            const len13 = WASM_VECTOR_LEN;
            const ptr14 = passArray32ToWasm0(layer_players, wasm.__wbindgen_export);
            const len14 = WASM_VECTOR_LEN;
            const ptr15 = passArray8ToWasm0(candidate_kind, wasm.__wbindgen_export);
            const len15 = WASM_VECTOR_LEN;
            const ptr16 = passArrayF64ToWasm0(candidate_amount, wasm.__wbindgen_export);
            const len16 = WASM_VECTOR_LEN;
            wasm.wasmevsession_new(retptr, hero_index, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, ptr10, len10, ptr11, len11, current_bet, ptr12, len12, ptr13, len13, ptr14, len14, ptr15, len15, ptr16, len16, trials, seed);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeObject(r1);
            }
            this.__wbg_ptr = r0;
            WasmEvSessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    seed() {
        const ret = wasm.wasmevsession_seed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} max_attempts
     */
    step(max_attempts) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmevsession_step(retptr, this.__wbg_ptr, max_attempts);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeObject(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    target() {
        const ret = wasm.wasmevsession_target(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    total_pot() {
        const ret = wasm.wasmevsession_total_pot(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmEvSession.prototype[Symbol.dispose] = WasmEvSession.prototype.free;

export class WasmSidePotSession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmSidePotSessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmsidepotsession_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    accepted() {
        const ret = wasm.wasmsidepotsession_accepted(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    done() {
        const ret = wasm.wasmsidepotsession_done(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    failed() {
        const ret = wasm.wasmsidepotsession_failed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    finish() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmsidepotsession_finish(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {Uint8Array} has_belief
     * @param {Float32Array} beliefs
     * @param {Int16Array} fixed
     * @param {Uint8Array} board
     * @param {Uint8Array} dead
     * @param {Float64Array} layer_amounts
     * @param {Uint32Array} layer_offsets
     * @param {Uint32Array} layer_players
     * @param {number} trials
     * @param {number} seed
     */
    constructor(has_belief, beliefs, fixed, board, dead, layer_amounts, layer_offsets, layer_players, trials, seed) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            const ptr0 = passArray8ToWasm0(has_belief, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passArrayF32ToWasm0(beliefs, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            const ptr2 = passArray16ToWasm0(fixed, wasm.__wbindgen_export);
            const len2 = WASM_VECTOR_LEN;
            const ptr3 = passArray8ToWasm0(board, wasm.__wbindgen_export);
            const len3 = WASM_VECTOR_LEN;
            const ptr4 = passArray8ToWasm0(dead, wasm.__wbindgen_export);
            const len4 = WASM_VECTOR_LEN;
            const ptr5 = passArrayF64ToWasm0(layer_amounts, wasm.__wbindgen_export);
            const len5 = WASM_VECTOR_LEN;
            const ptr6 = passArray32ToWasm0(layer_offsets, wasm.__wbindgen_export);
            const len6 = WASM_VECTOR_LEN;
            const ptr7 = passArray32ToWasm0(layer_players, wasm.__wbindgen_export);
            const len7 = WASM_VECTOR_LEN;
            wasm.wasmsidepotsession_new(retptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, trials, seed);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeObject(r1);
            }
            this.__wbg_ptr = r0;
            WasmSidePotSessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    seed() {
        const ret = wasm.wasmsidepotsession_seed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    snapshot() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmsidepotsession_snapshot(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} max_attempts
     */
    step(max_attempts) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmsidepotsession_step(retptr, this.__wbg_ptr, max_attempts);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeObject(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    target() {
        const ret = wasm.wasmsidepotsession_target(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    total_pot() {
        const ret = wasm.wasmsidepotsession_total_pot(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmSidePotSession.prototype[Symbol.dispose] = WasmSidePotSession.prototype.free;

export class WasmVariantEquitySession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmVariantEquitySessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmvariantequitysession_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    accepted() {
        const ret = wasm.wasmvariantequitysession_accepted(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    done() {
        const ret = wasm.wasmvariantequitysession_done(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    failed() {
        const ret = wasm.wasmvariantequitysession_failed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    finish() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmvariantequitysession_finish(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {boolean}
     */
    hi_lo() {
        const ret = wasm.wasmvariantequitysession_hi_lo(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {boolean} omaha
     * @param {number} hole_size
     * @param {Uint32Array} belief_offsets
     * @param {Uint32Array} combo_ids
     * @param {Float32Array} weights
     * @param {Int8Array} fixed
     * @param {Uint8Array} folded
     * @param {Uint8Array} has_belief
     * @param {Uint8Array} board
     * @param {Uint8Array} dead
     * @param {Float64Array} layer_amounts
     * @param {Uint32Array} layer_offsets
     * @param {Uint32Array} layer_players
     * @param {number} trials
     * @param {number} seed
     */
    constructor(omaha, hole_size, belief_offsets, combo_ids, weights, fixed, folded, has_belief, board, dead, layer_amounts, layer_offsets, layer_players, trials, seed) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            const ptr0 = passArray32ToWasm0(belief_offsets, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passArray32ToWasm0(combo_ids, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            const ptr2 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
            const len2 = WASM_VECTOR_LEN;
            const ptr3 = passArray8ToWasm0(fixed, wasm.__wbindgen_export);
            const len3 = WASM_VECTOR_LEN;
            const ptr4 = passArray8ToWasm0(folded, wasm.__wbindgen_export);
            const len4 = WASM_VECTOR_LEN;
            const ptr5 = passArray8ToWasm0(has_belief, wasm.__wbindgen_export);
            const len5 = WASM_VECTOR_LEN;
            const ptr6 = passArray8ToWasm0(board, wasm.__wbindgen_export);
            const len6 = WASM_VECTOR_LEN;
            const ptr7 = passArray8ToWasm0(dead, wasm.__wbindgen_export);
            const len7 = WASM_VECTOR_LEN;
            const ptr8 = passArrayF64ToWasm0(layer_amounts, wasm.__wbindgen_export);
            const len8 = WASM_VECTOR_LEN;
            const ptr9 = passArray32ToWasm0(layer_offsets, wasm.__wbindgen_export);
            const len9 = WASM_VECTOR_LEN;
            const ptr10 = passArray32ToWasm0(layer_players, wasm.__wbindgen_export);
            const len10 = WASM_VECTOR_LEN;
            wasm.wasmvariantequitysession_new(retptr, omaha, hole_size, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, ptr10, len10, trials, seed);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeObject(r1);
            }
            this.__wbg_ptr = r0;
            WasmVariantEquitySessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    seed() {
        const ret = wasm.wasmvariantequitysession_seed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    snapshot() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmvariantequitysession_snapshot(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} max_attempts
     */
    step(max_attempts) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmvariantequitysession_step(retptr, this.__wbg_ptr, max_attempts);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeObject(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    target() {
        const ret = wasm.wasmvariantequitysession_target(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    total_pot() {
        const ret = wasm.wasmvariantequitysession_total_pot(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmVariantEquitySession.prototype[Symbol.dispose] = WasmVariantEquitySession.prototype.free;

export class WasmVariantEvSession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WasmVariantEvSessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wasmvariantevsession_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    accepted() {
        const ret = wasm.wasmvariantevsession_accepted(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} index
     * @returns {number}
     */
    candidate_call_amount(index) {
        const ret = wasm.wasmvariantevsession_candidate_call_amount(this.__wbg_ptr, index);
        return ret;
    }
    /**
     * @returns {boolean}
     */
    done() {
        const ret = wasm.wasmvariantevsession_done(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    failed() {
        const ret = wasm.wasmvariantevsession_failed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    finish() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmvariantevsession_finish(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export2(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    hero_call() {
        const ret = wasm.wasmvariantevsession_hero_call(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {boolean}
     */
    hi_lo() {
        const ret = wasm.wasmvariantevsession_hi_lo(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {boolean} omaha
     * @param {number} hero_index
     * @param {Float64Array} stack
     * @param {Float64Array} total_committed
     * @param {Float64Array} committed_street
     * @param {Uint8Array} all_in
     * @param {Uint8Array} folded
     * @param {Uint8Array} has_belief
     * @param {Uint32Array} belief_offsets
     * @param {Uint32Array} combo_ids
     * @param {Float32Array} weights
     * @param {Int8Array} fixed
     * @param {Uint16Array} profile_index
     * @param {Float64Array} profiles
     * @param {Uint8Array} board
     * @param {Uint8Array} dead
     * @param {number} current_bet
     * @param {Uint8Array} candidate_kind
     * @param {Float64Array} candidate_amount
     * @param {Float64Array} candidate_raise_to
     * @param {number} trials
     * @param {number} seed
     */
    constructor(omaha, hero_index, stack, total_committed, committed_street, all_in, folded, has_belief, belief_offsets, combo_ids, weights, fixed, profile_index, profiles, board, dead, current_bet, candidate_kind, candidate_amount, candidate_raise_to, trials, seed) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            const ptr0 = passArrayF64ToWasm0(stack, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            const ptr1 = passArrayF64ToWasm0(total_committed, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            const ptr2 = passArrayF64ToWasm0(committed_street, wasm.__wbindgen_export);
            const len2 = WASM_VECTOR_LEN;
            const ptr3 = passArray8ToWasm0(all_in, wasm.__wbindgen_export);
            const len3 = WASM_VECTOR_LEN;
            const ptr4 = passArray8ToWasm0(folded, wasm.__wbindgen_export);
            const len4 = WASM_VECTOR_LEN;
            const ptr5 = passArray8ToWasm0(has_belief, wasm.__wbindgen_export);
            const len5 = WASM_VECTOR_LEN;
            const ptr6 = passArray32ToWasm0(belief_offsets, wasm.__wbindgen_export);
            const len6 = WASM_VECTOR_LEN;
            const ptr7 = passArray32ToWasm0(combo_ids, wasm.__wbindgen_export);
            const len7 = WASM_VECTOR_LEN;
            const ptr8 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
            const len8 = WASM_VECTOR_LEN;
            const ptr9 = passArray8ToWasm0(fixed, wasm.__wbindgen_export);
            const len9 = WASM_VECTOR_LEN;
            const ptr10 = passArray16ToWasm0(profile_index, wasm.__wbindgen_export);
            const len10 = WASM_VECTOR_LEN;
            const ptr11 = passArrayF64ToWasm0(profiles, wasm.__wbindgen_export);
            const len11 = WASM_VECTOR_LEN;
            const ptr12 = passArray8ToWasm0(board, wasm.__wbindgen_export);
            const len12 = WASM_VECTOR_LEN;
            const ptr13 = passArray8ToWasm0(dead, wasm.__wbindgen_export);
            const len13 = WASM_VECTOR_LEN;
            const ptr14 = passArray8ToWasm0(candidate_kind, wasm.__wbindgen_export);
            const len14 = WASM_VECTOR_LEN;
            const ptr15 = passArrayF64ToWasm0(candidate_amount, wasm.__wbindgen_export);
            const len15 = WASM_VECTOR_LEN;
            const ptr16 = passArrayF64ToWasm0(candidate_raise_to, wasm.__wbindgen_export);
            const len16 = WASM_VECTOR_LEN;
            wasm.wasmvariantevsession_new(retptr, omaha, hero_index, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, ptr10, len10, ptr11, len11, ptr12, len12, ptr13, len13, current_bet, ptr14, len14, ptr15, len15, ptr16, len16, trials, seed);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeObject(r1);
            }
            this.__wbg_ptr = r0;
            WasmVariantEvSessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    seed() {
        const ret = wasm.wasmvariantevsession_seed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} max_attempts
     */
    step(max_attempts) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
            wasm.wasmvariantevsession_step(retptr, this.__wbg_ptr, max_attempts);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeObject(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    target() {
        const ret = wasm.wasmvariantevsession_target(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    total_pot() {
        const ret = wasm.wasmvariantevsession_total_pot(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) WasmVariantEvSession.prototype[Symbol.dispose] = WasmVariantEvSession.prototype.free;

/**
 * [count, comboIds..., weights...] for the sampled post-draw belief.
 * @param {Uint32Array} combo_ids
 * @param {Float32Array} weights
 * @param {number} draw_count
 * @param {number} dead_lo
 * @param {number} dead_hi
 * @param {number} samples
 * @param {number} seed
 * @returns {Float64Array}
 */
export function build_post_draw(combo_ids, weights, draw_count, dead_lo, dead_hi, samples, seed) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray32ToWasm0(combo_ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
        const len1 = WASM_VECTOR_LEN;
        wasm.build_post_draw(retptr, ptr0, len0, ptr1, len1, draw_count, dead_lo, dead_hi, samples, seed);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v3 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v3;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @param {Uint8Array} cards
 * @returns {number}
 */
export function combo_rank(cards) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray8ToWasm0(cards, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.combo_rank(retptr, ptr0, len0);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
        if (r2) {
            throw takeObject(r1);
        }
        return r0 >>> 0;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @param {number} id
 * @param {number} hole_size
 * @returns {Uint8Array}
 */
export function combo_unrank(id, hole_size) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        wasm.combo_unrank(retptr, id, hole_size);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
        var r3 = getDataViewMemory0().getInt32(retptr + 4 * 3, true);
        if (r3) {
            throw takeObject(r2);
        }
        var v1 = getArrayU8FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 1, 1);
        return v1;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * Per combo: score, category, pairRank, tripsRank, maxSuit, flushDraw,
 * straightDraw, drawQuality, highCards, drawCountHint, bucket.
 * @param {Uint32Array} combo_ids
 * @param {number} hole_size
 * @returns {Float64Array}
 */
export function draw_feature_packet(combo_ids, hole_size) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray32ToWasm0(combo_ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.draw_feature_packet(retptr, ptr0, len0, hole_size);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v2 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v2;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @param {number} e
 * @returns {number}
 */
export function evaluate5(a, b, c, d, e) {
    const ret = wasm.evaluate5(a, b, c, d, e);
    return ret >>> 0;
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @param {number} e
 * @param {number} f
 * @returns {number}
 */
export function evaluate6(a, b, c, d, e, f) {
    const ret = wasm.evaluate6(a, b, c, d, e, f);
    return ret >>> 0;
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @param {number} e
 * @param {number} f
 * @param {number} g
 * @returns {number}
 */
export function evaluate7(a, b, c, d, e, f, g) {
    const ret = wasm.evaluate7(a, b, c, d, e, f, g);
    return ret >>> 0;
}

/**
 * @param {Uint8Array} cards
 * @returns {number}
 */
export function evaluate_best(cards) {
    const ptr0 = passArray8ToWasm0(cards, wasm.__wbindgen_export);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.evaluate_best(ptr0, len0);
    return ret >>> 0;
}

/**
 * @param {Uint8Array} hole
 * @param {Uint8Array} board
 * @returns {number}
 */
export function evaluate_omaha_high(hole, board) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray8ToWasm0(hole, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(board, wasm.__wbindgen_export);
        const len1 = WASM_VECTOR_LEN;
        wasm.evaluate_omaha_high(retptr, ptr0, len0, ptr1, len1);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
        if (r2) {
            throw takeObject(r1);
        }
        return r0 >>> 0;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @param {Uint8Array} hole
 * @param {Uint8Array} board
 * @returns {number}
 */
export function evaluate_omaha_low(hole, board) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray8ToWasm0(hole, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(board, wasm.__wbindgen_export);
        const len1 = WASM_VECTOR_LEN;
        wasm.evaluate_omaha_low(retptr, ptr0, len0, ptr1, len1);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
        if (r2) {
            throw takeObject(r1);
        }
        return r0 >>> 0;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * Layout: [valid, category, percentile, bucket, drawFlags, overcards, score],
 * each of length 1326.
 * @param {Uint8Array} board
 * @returns {Float64Array}
 */
export function holdem_feature_packet(board) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray8ToWasm0(board, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.holdem_feature_packet(retptr, ptr0, len0);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v2 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v2;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @returns {number}
 */
export function low_none() {
    const ret = wasm.low_none();
    return ret >>> 0;
}

/**
 * @param {number} seed
 * @returns {number}
 */
export function mix_seed(seed) {
    const ret = wasm.mix_seed(seed);
    return ret >>> 0;
}

/**
 * Per combo: highScore, highCategory, highBucket, lowScore, lowBucket,
 * twoWay, highDrawQuality, lowDrawQuality, policyBucket.
 * @param {Uint32Array} combo_ids
 * @param {number} hole_size
 * @param {Uint8Array} board
 * @returns {Float64Array}
 */
export function omaha_feature_packet(combo_ids, hole_size, board) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray32ToWasm0(combo_ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(board, wasm.__wbindgen_export);
        const len1 = WASM_VECTOR_LEN;
        wasm.omaha_feature_packet(retptr, ptr0, len0, hole_size, ptr1, len1);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v3 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v3;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * Next integers in [0, n), for oracle parity tests.
 * @param {number} seed
 * @param {number} n
 * @param {number} count
 * @returns {Uint32Array}
 */
export function rng_ints(seed, n, count) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        wasm.rng_ints(retptr, seed, n, count);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v1 = getArrayU32FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 4, 4);
        return v1;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * First `count` values of the seeded stream, for oracle parity tests.
 * @param {number} seed
 * @param {number} count
 * @returns {Float64Array}
 */
export function rng_values(seed, count) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        wasm.rng_values(retptr, seed, count);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v1 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v1;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * Numeric part of outs-vs-field: [baseline, trialsPerCandidate, count,
 * (card, equity) * count]. Tags and labels are built in TypeScript.
 * @param {Uint8Array} hero
 * @param {Uint8Array} board
 * @param {Uint8Array} villain_weights
 * @param {Int16Array} villain_fixed
 * @param {number} seed
 * @param {number} max_evaluations
 * @returns {Float64Array}
 */
export function run_outs(hero, board, villain_weights, villain_fixed, seed, max_evaluations) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
        const ptr0 = passArray8ToWasm0(hero, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArray8ToWasm0(board, wasm.__wbindgen_export);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArray8ToWasm0(villain_weights, wasm.__wbindgen_export);
        const len2 = WASM_VECTOR_LEN;
        const ptr3 = passArray16ToWasm0(villain_fixed, wasm.__wbindgen_export);
        const len3 = WASM_VECTOR_LEN;
        wasm.run_outs(retptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, seed, max_evaluations);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
        var r3 = getDataViewMemory0().getInt32(retptr + 4 * 3, true);
        if (r3) {
            throw takeObject(r2);
        }
        var v5 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export2(r0, r1 * 8, 8);
        return v5;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * @param {number} mask
 * @returns {number}
 */
export function straight_high(mask) {
    const ret = wasm.straight_high(mask);
    return ret;
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_bb96b2010945f0bc: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbindgen_cast_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return addHeapObject(ret);
        },
    };
    return {
        __proto__: null,
        "./poker_core_bg.js": import0,
    };
}

const WasmEquitySessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmequitysession_free(ptr, 1));
const WasmEvSessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmevsession_free(ptr, 1));
const WasmSidePotSessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmsidepotsession_free(ptr, 1));
const WasmVariantEquitySessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmvariantequitysession_free(ptr, 1));
const WasmVariantEvSessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wasmvariantevsession_free(ptr, 1));

function addHeapObject(obj) {
    if (heap_next === heap.length) heap.push(heap.length + 1);
    const idx = heap_next;
    heap_next = heap[idx];

    heap[idx] = obj;
    return idx;
}

function dropObject(idx) {
    if (idx < 1028) return;
    heap[idx] = heap_next;
    heap_next = idx;
}

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayU32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    return decodeText(ptr >>> 0, len);
}

let cachedUint16ArrayMemory0 = null;
function getUint16ArrayMemory0() {
    if (cachedUint16ArrayMemory0 === null || cachedUint16ArrayMemory0.byteLength === 0) {
        cachedUint16ArrayMemory0 = new Uint16Array(wasm.memory.buffer);
    }
    return cachedUint16ArrayMemory0;
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function getObject(idx) { return heap[idx]; }

let heap = new Array(1024).fill(undefined);
heap.push(undefined, null, true, false);

let heap_next = heap.length;

function passArray16ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 2, 2) >>> 0;
    getUint16ArrayMemory0().set(arg, ptr / 2);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getFloat32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function takeObject(idx) {
    const ret = getObject(idx);
    dropObject(idx);
    return ret;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
        cachedTextDecoder.decode();
        numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedDataViewMemory0 = null;
    cachedFloat32ArrayMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedUint16ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;


    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('poker_core_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
