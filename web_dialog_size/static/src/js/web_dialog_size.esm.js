import {Component, useState} from "@odoo/owl";
import {ActionDialog} from "@web/webclient/actions/action_dialog";
import {Dialog} from "@web/core/dialog/dialog";
import {SelectCreateDialog} from "@web/views/view_dialogs/select_create_dialog";
import {patch} from "@web/core/utils/patch";
import {useService} from "@web/core/utils/hooks";
import {browser} from "@web/core/browser/browser";

function triggerWindowResize() {
    requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
    });
}

export class ExpandButton extends Component {
    static props = {
        getsize: Function,
        getoriginalsize: {type: Function, optional: true},
        setsize: Function,
        size: {type: String, optional: true},
    };
    setup() {
        this.original_size = this.props.getoriginalsize
            ? this.props.getoriginalsize()
            : this.props.getsize() !== "dialog_full_screen"
              ? this.props.getsize()
              : "md";
    }

    dialog_button_extend() {
        this.props.setsize("dialog_full_screen");
        browser.localStorage.setItem("odoo.web_dialog_size.value", "true");
        triggerWindowResize();
    }

    dialog_button_restore() {
        this.props.setsize(this.original_size);
        browser.localStorage.setItem("odoo.web_dialog_size.value", "false");
        triggerWindowResize();
    }
}

ExpandButton.template = "web_dialog_size.ExpandButton";

patch(Dialog.prototype, {
    setup() {
        super.setup();
        this.setSize = this.setSize.bind(this);
        this.getSize = this.getSize.bind(this);
        this.getOriginalSize = this.getOriginalSize.bind(this);
        const storedValue = browser.localStorage.getItem("odoo.web_dialog_size.value");
        const lastServerValue = browser.localStorage.getItem(
            "odoo.web_dialog_size.last_server_value"
        );
        this.webDialogState = useState({
            maximized: storedValue === "true",
            userToggled: false,
        });
        const orm = useService("orm");
        orm.call("ir.config_parameter", "get_web_dialog_size_config").then((config) => {
            const serverValue = String(Boolean(config.default_maximize));
            if (serverValue !== lastServerValue) {
                browser.localStorage.setItem(
                    "odoo.web_dialog_size.last_server_value",
                    serverValue
                );
                if (
                    !this.webDialogState.userToggled &&
                    (storedValue === null || storedValue === lastServerValue)
                ) {
                    browser.localStorage.setItem(
                        "odoo.web_dialog_size.value",
                        serverValue
                    );
                    this.webDialogState.maximized = serverValue === "true";
                    triggerWindowResize();
                }
            }
        });
    },
    setSize(size) {
        this.webDialogState.userToggled = true;
        this.webDialogState.maximized = size === "dialog_full_screen";
    },
    getSize() {
        return this.webDialogState.maximized ? "dialog_full_screen" : this.props.size;
    },
    getOriginalSize() {
        return this.props.size;
    },
});

Object.assign(ActionDialog.components, {ExpandButton});
SelectCreateDialog.components = Object.assign(SelectCreateDialog.components || {}, {
    ExpandButton,
});
Dialog.components = Object.assign(Dialog.components || {}, {ExpandButton});
// Keep Odoo's standard dialog sizes and add the custom maximized size.
const coreValidateDialogSize = Dialog.props.size.validate;
Dialog.props.size.validate = (size) =>
    coreValidateDialogSize(size) || size === "dialog_full_screen";
